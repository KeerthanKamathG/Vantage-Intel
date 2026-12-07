import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  ChangeLog,
  CompetitorRecord,
  CompetitorSnapshot,
  PipelineProgressEvent,
} from './src/types.ts';
import { buildRealisticDemoDatabase } from './server/demoData.ts';
import { fetchCompetitorPage, normalizePublicUrlInput, ScraperError } from './server/fetcher.ts';
import {
  buildSimulatedMarketUpdateText,
  detectProfileChanges,
  discoverCompetitorsForCompany,
  enrichDiscoveredProfilesBatch,
  extractCompetitorProfile,
  generateStrategicBrief,
  researchCompetitorProfileByUrl,
} from './server/gemini.ts';
import { createEmptyDatabase, readDatabase, writeDatabase } from './server/store.ts';

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

function sendSseEvent(res: Response, event: PipelineProgressEvent): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

function normalizeDomain(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return 'custom-input';
  }
}

function findMatchingCompetitor(
  competitors: CompetitorRecord[],
  targetCompetitorId: string | undefined,
  domain: string,
  extractedName: string
): CompetitorRecord | undefined {
  if (targetCompetitorId) {
    const byId = competitors.find((c) => c.id === targetCompetitorId);
    if (byId) return byId;
  }
  const cleanExtracted = extractedName.trim().toLowerCase();
  return competitors.find(
    (c) =>
      c.name.trim().toLowerCase() === cleanExtracted ||
      (domain !== 'custom-input' && c.domain === domain)
  );
}

async function enrichAndAppendCompetitors(params: {
  res: Response;
  db: Awaited<ReturnType<typeof readDatabase>>;
  anchorCompetitor: CompetitorRecord;
}): Promise<number> {
  const { res, db, anchorCompetitor } = params;

  sendSseEvent(res, {
    stage: 'discovering',
    message: `Searching Google for direct competitors of ${anchorCompetitor.name}...`,
  });

  const drafts = await discoverCompetitorsForCompany({
    targetProfile: anchorCompetitor.latestProfile,
    targetUrl: anchorCompetitor.sourceUrl,
    excludeNames: db.competitors.map((c) => c.name),
  });

  if (drafts.length === 0) return 0;

  sendSseEvent(res, {
    stage: 'discovering',
    message: `Found ${drafts.length} competitors (${drafts.map((d) => d.profile.competitor_name).join(', ')}). Verifying live pricing & profiles...`,
  });

  // Step 1: Fetch all discovered competitor URLs in parallel (pure HTTP, zero Gemini quota)
  const fetchedResults = await Promise.allSettled(
    drafts.map(async (draft) => {
      const fetched = await fetchCompetitorPage(draft.source_url, 5000);
      return fetched;
    })
  );

  // Step 2: Enrich any successfully fetched live pages in ONE batched Gemini call
  const liveItems: Array<{ idx: number; name: string; url: string; cleanText: string; domain: string }> = [];
  fetchedResults.forEach((resItem, idx) => {
    if (resItem.status === 'fulfilled') {
      liveItems.push({
        idx,
        name: drafts[idx].profile.competitor_name,
        url: resItem.value.finalUrl,
        cleanText: resItem.value.cleanText,
        domain: resItem.value.domain,
      });
    }
  });

  let enrichedProfilesByIdx = new Map<number, (typeof drafts)[0]['profile']>();
  if (liveItems.length > 0) {
    try {
      const batchProfiles = await enrichDiscoveredProfilesBatch(
        liveItems.map((it) => ({ name: it.name, url: it.url, cleanText: it.cleanText }))
      );
      liveItems.forEach((item, batchIdx) => {
        const prof = batchProfiles[batchIdx];
        if (prof && prof.pricing_tiers && prof.pricing_tiers.length > 0) {
          enrichedProfilesByIdx.set(item.idx, prof);
        }
      });
    } catch {
      // Keep discovery profiles cleanly if batch enrichment hits a transient error
    }
  }

  let addedCount = 0;
  drafts.forEach((draft, idx) => {
    const fetchResult = fetchedResults[idx];
    const fetched = fetchResult?.status === 'fulfilled' ? fetchResult.value : null;
    const profile = enrichedProfilesByIdx.get(idx) ?? draft.profile;
    const finalUrl = fetched?.finalUrl ?? draft.source_url;
    const domain = fetched?.domain ?? normalizeDomain(finalUrl);
    const rawTextExcerpt = fetched ? fetched.cleanText.slice(0, 500) : draft.grounded_summary;
    const sourceMode: CompetitorSnapshot['sourceMode'] = fetched ? 'url' : 'raw_text';

    const nowIso = new Date().toISOString();
    const compId = `comp_${crypto.randomUUID().slice(0, 8)}`;
    const snapId = `snap_${crypto.randomUUID().slice(0, 8)}`;

    const candidate: CompetitorRecord = {
      id: compId,
      name: profile.competitor_name || draft.profile.competitor_name,
      domain,
      sourceUrl: finalUrl,
      isBaseline: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      latestProfile: profile,
      snapshots: [
        {
          id: snapId,
          competitorId: compId,
          timestamp: nowIso,
          label: 'Auto-Discovered Competitor',
          sourceUrl: finalUrl,
          sourceMode,
          rawTextExcerpt,
          profile,
        },
      ],
    };

    const duplicate = findMatchingCompetitor(
      db.competitors,
      undefined,
      candidate.domain,
      candidate.name
    );
    if (!duplicate) {
      db.competitors.push(candidate);
      addedCount++;
    }
  });

  return addedCount;
}

async function runPipelineAndPersist(params: {
  res: Response;
  sourceUrl: string;
  rawText?: string;
  competitorId?: string;
  competitorNameHint?: string;
  sourceMode: 'url' | 'raw_text' | 'simulation';
  snapshotLabel: string;
  startupContext?: string;
  autoDiscover?: boolean;
  replaceWorkspace?: boolean;
}): Promise<void> {
  const {
    res,
    sourceUrl,
    rawText,
    competitorId,
    competitorNameHint,
    sourceMode,
    snapshotLabel,
    replaceWorkspace,
  } = params;

  let cleanText = (rawText ?? '').trim();
  let finalUrl = sourceUrl.trim() || 'https://manual-entry.local';
  if (sourceMode === 'url') {
    try {
      finalUrl = normalizePublicUrlInput(finalUrl);
    } catch (err) {
      if (err instanceof ScraperError) {
        sendSseEvent(res, {
          stage: 'error',
          message: err.message,
          errorCode: err.code,
          errorDetail: err.message,
        });
        return;
      }
    }
  }
  let domain = normalizeDomain(finalUrl);
  let fallbackInfo: { reason: string; partialText?: string } | null = null;

  // Stage 1: Source Monitoring
  if (sourceMode === 'url') {
    sendSseEvent(res, {
      stage: 'fetching',
      message: `Fetching Source: ${finalUrl}`,
    });
    try {
      const fetched = await fetchCompetitorPage(finalUrl);
      cleanText = fetched.cleanText;
      finalUrl = fetched.finalUrl;
      domain = fetched.domain;
    } catch (err) {
      if (err instanceof ScraperError) {
        if (err.code === 'BOT_BLOCKED' || err.code === 'EMPTY_CONTENT') {
          fallbackInfo = {
            reason: err.message,
            partialText: err.partialText,
          };
          cleanText = (err.partialText ?? '').trim();
        } else {
          sendSseEvent(res, {
            stage: 'error',
            message: err.message,
            errorCode: err.code,
            errorDetail: err.message,
          });
          return;
        }
      } else {
        sendSseEvent(res, {
          stage: 'error',
          message: 'Unexpected error while fetching URL.',
          errorCode: 'FETCH_FAILED',
          errorDetail: (err as Error)?.message ?? 'Unknown fetch error',
        });
        return;
      }
    }
  } else {
    sendSseEvent(res, {
      stage: 'fetching',
      message:
        sourceMode === 'simulation'
          ? `Generating simulated market update for ${competitorNameHint ?? 'competitor'}...`
          : 'Validating pasted competitor source text...',
    });
    if (cleanText.length < 40) {
      sendSseEvent(res, {
        stage: 'error',
        message: 'Please provide at least 40 characters of competitor pricing or feature text.',
        errorCode: 'EMPTY_CONTENT',
      });
      return;
    }
  }

  // Stage 2: Structured Extraction via Gemini
  sendSseEvent(res, {
    stage: 'extracting',
    message: fallbackInfo
      ? `Direct HTML restricted (${fallbackInfo.reason}) — analyzing public intelligence for ${domain} via Gemini...`
      : 'Extracting Pricing & Features via Gemini...',
  });

  let extractedProfile;
  try {
    extractedProfile = fallbackInfo
      ? await researchCompetitorProfileByUrl({
          sourceUrl: finalUrl,
          partialText: fallbackInfo.partialText,
          blockReason: fallbackInfo.reason,
          hintName: competitorNameHint,
        })
      : await extractCompetitorProfile(cleanText, finalUrl, competitorNameHint);
  } catch (err) {
    sendSseEvent(res, {
      stage: 'error',
      message: (err as Error)?.message ?? 'Gemini structured extraction failed.',
      errorCode: 'GEMINI_ERROR',
      errorDetail: (err as Error)?.message,
    });
    return;
  }

  // Load existing DB or wipe clean for a brand-new website search
  const db = replaceWorkspace && !competitorId ? createEmptyDatabase() : await readDatabase();
  const existing = findMatchingCompetitor(
    db.competitors,
    competitorId,
    domain,
    extractedProfile.competitor_name
  );
  const nowIso = new Date().toISOString();
  const compId = existing?.id ?? `comp_${crypto.randomUUID().slice(0, 8)}`;

  const newSnapshot: CompetitorSnapshot = {
    id: `snap_${crypto.randomUUID().slice(0, 8)}`,
    competitorId: compId,
    timestamp: nowIso,
    label: fallbackInfo ? `${snapshotLabel} (Web Intelligence)` : snapshotLabel,
    sourceUrl: existing?.sourceUrl && sourceMode !== 'url' ? existing.sourceUrl : finalUrl,
    sourceMode,
    rawTextExcerpt: cleanText
      ? cleanText.slice(0, 500)
      : `Web intelligence analysis (${fallbackInfo?.reason ?? 'restricted HTML'})`,
    profile: extractedProfile,
  };

  // Stage 3: Change Detection
  let newChanges: ChangeLog[] = [];
  if (existing && existing.snapshots.length > 0) {
    sendSseEvent(res, {
      stage: 'diffing',
      message: `Running Diff Engine against previous ${existing.name} snapshot...`,
    });

    const prevSnapshot = existing.snapshots[existing.snapshots.length - 1];
    try {
      newChanges = await detectProfileChanges({
        competitorId: compId,
        competitorName: extractedProfile.competitor_name || existing.name,
        sourceUrl: newSnapshot.sourceUrl,
        previousProfile: prevSnapshot.profile,
        newProfile: extractedProfile,
        previousSnapshotId: prevSnapshot.id,
        newSnapshotId: newSnapshot.id,
        timestamp: nowIso,
      });
    } catch (err) {
      sendSseEvent(res, {
        stage: 'error',
        message: (err as Error)?.message ?? 'Change detection failed.',
        errorCode: 'GEMINI_ERROR',
      });
      return;
    }
  } else {
    sendSseEvent(res, {
      stage: 'diffing',
      message: 'Baseline snapshot recorded (first scan for this competitor).',
    });
  }

  // Stage 4: Update persistent database & Strategic Insights
  sendSseEvent(res, {
    stage: 'analyzing',
    message: 'Updating Competitive Matrix & Intelligence Store...',
  });

  let updatedCompetitor: CompetitorRecord;
  if (existing) {
    updatedCompetitor = {
      ...existing,
      name: extractedProfile.competitor_name || existing.name,
      sourceUrl: sourceMode === 'url' ? finalUrl : existing.sourceUrl,
      domain: domain !== 'custom-input' ? domain : existing.domain,
      updatedAt: nowIso,
      latestProfile: extractedProfile,
      snapshots: [...existing.snapshots, newSnapshot],
    };
    db.competitors = db.competitors.map((c) => (c.id === compId ? updatedCompetitor : c));
  } else {
    updatedCompetitor = {
      id: compId,
      name: extractedProfile.competitor_name,
      domain,
      sourceUrl: finalUrl,
      createdAt: nowIso,
      updatedAt: nowIso,
      latestProfile: extractedProfile,
      snapshots: [newSnapshot],
    };
    db.competitors = [updatedCompetitor, ...db.competitors];
  }

  if (newChanges.length > 0) {
    db.changes = [...newChanges, ...db.changes];
  }

  let discoveredCount = 0;
  if (params.autoDiscover && !existing) {
    updatedCompetitor.isBaseline = true;
    db.competitors = db.competitors.map((c) => (c.id === compId ? updatedCompetitor : c));
    try {
      discoveredCount = await enrichAndAppendCompetitors({
        res,
        db,
        anchorCompetitor: updatedCompetitor,
      });
    } catch {
      // Non-fatal if discovery hits transient rate limit; primary company is still saved
    }
  }

  // Stage 4: Update persistent database & Strategic Insights
  sendSseEvent(res, {
    stage: 'analyzing',
    message:
      discoveredCount > 0
        ? `Synthesizing strategy across ${updatedCompetitor.name} and ${discoveredCount} competitors...`
        : 'Updating Competitive Matrix & Intelligence Store...',
  });

  const effectiveContext =
    (!replaceWorkspace ? params.startupContext : undefined) ||
    `${updatedCompetitor.name} — ${updatedCompetitor.latestProfile.tagline_and_positioning}`;

  if (db.competitors.length >= 2 && (newChanges.length > 0 || discoveredCount > 0)) {
    try {
      db.strategicBrief = await generateStrategicBrief(
        db.competitors,
        db.changes,
        effectiveContext
      );
    } catch {
      // Non-fatal if strategy refresh hits transient limit; user can regenerate explicitly
    }
  }

  await writeDatabase(db);

  const fallbackNote = fallbackInfo ? ' (analyzed via Gemini Web Intelligence)' : '';

  sendSseEvent(res, {
    stage: 'complete',
    message:
      discoveredCount > 0
        ? `Scan complete — captured ${updatedCompetitor.name}${fallbackNote} and discovered ${discoveredCount} direct competitors.`
        : newChanges.length > 0
          ? `Scan complete — ${newChanges.length} change${newChanges.length === 1 ? '' : 's'} detected for ${updatedCompetitor.name}${fallbackNote}.`
          : `Baseline profile captured for ${updatedCompetitor.name}${fallbackNote}.`,
    competitor: updatedCompetitor,
    newChanges,
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  // GET current persistent intelligence state
  app.get('/api/state', async (_req: Request, res: Response) => {
    try {
      const db = await readDatabase();
      res.json(db);
    } catch (err) {
      res.status(500).json({ error: (err as Error)?.message ?? 'Failed to read intelligence store' });
    }
  });

  // POST load realistic demo dataset (Linear, ClickUp, Asana)
  app.post('/api/demo', async (_req: Request, res: Response) => {
    try {
      const demo = buildRealisticDemoDatabase();
      await writeDatabase(demo);
      res.json(demo);
    } catch (err) {
      res.status(500).json({ error: (err as Error)?.message ?? 'Failed to load demo dataset' });
    }
  });

  // POST reset database to clean empty state
  app.post('/api/reset', async (_req: Request, res: Response) => {
    try {
      const empty = createEmptyDatabase();
      await writeDatabase(empty);
      res.json(empty);
    } catch (err) {
      res.status(500).json({ error: (err as Error)?.message ?? 'Failed to reset store' });
    }
  });

  // DELETE a tracked competitor and its change logs
  app.delete('/api/competitors/:id', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '');
      const db = await readDatabase();
      const exists = db.competitors.some((c) => c.id === id);
      if (!exists) {
        res.status(404).json({ error: 'Competitor not found' });
        return;
      }
      db.competitors = db.competitors.filter((c) => c.id !== id);
      db.changes = db.changes.filter((ch) => ch.competitorId !== id);
      await writeDatabase(db);
      res.json(db);
    } catch (err) {
      res.status(500).json({ error: (err as Error)?.message ?? 'Failed to delete competitor' });
    }
  });

  // POST scan a new URL or raw text via SSE live pipeline
  app.post('/api/scan', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const body = (req.body ?? {}) as {
      url?: string;
      rawText?: string;
      competitorId?: string;
      competitorName?: string;
      startupContext?: string;
      autoDiscover?: boolean;
      replaceWorkspace?: boolean;
    };

    const hasRawText = typeof body.rawText === 'string' && body.rawText.trim().length > 0;
    const sourceUrl = typeof body.url === 'string' ? body.url.trim() : '';

    if (!hasRawText && !sourceUrl) {
      sendSseEvent(res, {
        stage: 'error',
        message: 'Provide either a public competitor URL or raw page text.',
        errorCode: 'INVALID_URL',
      });
      res.end();
      return;
    }

    try {
      await runPipelineAndPersist({
        res,
        sourceUrl: sourceUrl || 'https://pasted-source.local',
        rawText: body.rawText,
        competitorId: body.competitorId,
        competitorNameHint: body.competitorName,
        sourceMode: hasRawText ? 'raw_text' : 'url',
        snapshotLabel: hasRawText ? 'Manual Text Scan' : 'Live URL Scan',
        startupContext: body.startupContext,
        autoDiscover: body.autoDiscover !== false,
        replaceWorkspace: body.replaceWorkspace !== false && !body.competitorId,
      });
    } catch (err) {
      sendSseEvent(res, {
        stage: 'error',
        message: (err as Error)?.message ?? 'Pipeline execution failed.',
        errorCode: 'GEMINI_ERROR',
      });
    } finally {
      res.end();
    }
  });

  // POST discover real competitors for an already-tracked company via SSE
  app.post('/api/discover', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const body = (req.body ?? {}) as { competitorId?: string; startupContext?: string };
      const db = await readDatabase();
      if (db.competitors.length === 0) {
        sendSseEvent(res, {
          stage: 'error',
          message: 'Scan a company URL first before discovering competitors.',
          errorCode: 'EMPTY_CONTENT',
        });
        res.end();
        return;
      }

      const anchor =
        (body.competitorId
          ? db.competitors.find((c) => c.id === body.competitorId)
          : undefined) ?? db.competitors[0];

      anchor.isBaseline = true;
      db.competitors = db.competitors.map((c) => (c.id === anchor.id ? anchor : c));

      const addedCount = await enrichAndAppendCompetitors({
        res,
        db,
        anchorCompetitor: anchor,
      });

      sendSseEvent(res, {
        stage: 'analyzing',
        message: `Updating Competitive Matrix & Strategic Brief across ${db.competitors.length} tracked companies...`,
      });

      const effectiveContext =
        (body.startupContext ?? '').trim() ||
        `${anchor.name} — ${anchor.latestProfile.tagline_and_positioning}`;

      if (db.competitors.length >= 2) {
        try {
          db.strategicBrief = await generateStrategicBrief(
            db.competitors,
            db.changes,
            effectiveContext
          );
        } catch {
          // Non-fatal
        }
      }

      await writeDatabase(db);

      sendSseEvent(res, {
        stage: 'complete',
        message:
          addedCount > 0
            ? `Discovered and added ${addedCount} direct competitors for ${anchor.name}.`
            : `No new unique competitors were found beyond those already tracked.`,
        competitor: anchor,
      });
    } catch (err) {
      sendSseEvent(res, {
        stage: 'error',
        message: (err as Error)?.message ?? 'Competitor discovery failed.',
        errorCode: 'GEMINI_ERROR',
      });
    } finally {
      res.end();
    }
  });

  // POST simulate a real-time market change on an existing competitor via SSE pipeline
  app.post('/api/simulate', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const body = (req.body ?? {}) as { competitorId?: string; startupContext?: string };
      const db = await readDatabase();
      if (db.competitors.length === 0) {
        sendSseEvent(res, {
          stage: 'error',
          message: 'Scan a competitor URL or load the demo dataset first before simulating a market change.',
          errorCode: 'EMPTY_CONTENT',
        });
        res.end();
        return;
      }

      const target =
        (body.competitorId
          ? db.competitors.find((c) => c.id === body.competitorId)
          : undefined) ?? db.competitors[0];

      const { simulatedText, scenarioLabel } = buildSimulatedMarketUpdateText(target);

      await runPipelineAndPersist({
        res,
        sourceUrl: target.sourceUrl,
        rawText: simulatedText,
        competitorId: target.id,
        competitorNameHint: target.name,
        sourceMode: 'simulation',
        snapshotLabel: `Simulated: ${scenarioLabel}`,
        startupContext: body.startupContext,
      });
    } catch (err) {
      sendSseEvent(res, {
        stage: 'error',
        message: (err as Error)?.message ?? 'Simulation pipeline failed.',
        errorCode: 'GEMINI_ERROR',
      });
    } finally {
      res.end();
    }
  });

  // POST generate strategic brief from all current profiles + change logs
  app.post('/api/strategy', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { startupContext?: string };
      const startupContext =
        (body.startupContext ?? '').trim() ||
        'Early-stage B2B SaaS startup building an AI-native workflow platform for 5–50 person product teams.';

      const db = await readDatabase();
      if (db.competitors.length === 0) {
        res.status(400).json({
          error: 'Track at least one competitor before generating a strategic brief.',
        });
        return;
      }

      const brief = await generateStrategicBrief(db.competitors, db.changes, startupContext);
      db.strategicBrief = brief;
      await writeDatabase(db);
      res.json(brief);
    } catch (err) {
      res.status(500).json({
        error: (err as Error)?.message ?? 'Failed to generate strategic brief.',
      });
    }
  });

  // Vite dev middleware or static production serving
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vantage Intel server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
