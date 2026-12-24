import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { analyzeComplaint, ComplaintMetadata } from '../services/complaintAnalysisService';
import { AuthenticatedRequest, authenticateToken, authorizeUser } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

function responseData(analysis: ReturnType<typeof analyzeComplaint>) {
  return {
    complaintSummary: analysis.incidentSummary,
    caseCategory: analysis.legalCategory,
    problemAnalysis: [
      analysis.problemAnalysis.whatHappened,
      analysis.problemAnalysis.possibleLiability,
    ].join(' '),
    applicableLaws: analysis.applicableSections.map(section => ({
      actName: section.act,
      section: section.section,
      explanation: section.description,
      reason: section.relevance,
      punishment: section.punishment,
      classification: section.status,
      officialSource: section.officialSource,
    })),
    missingInformation: analysis.missingInformation,
    evidenceChecklist: analysis.evidenceChecklist,
    recommendedActions: analysis.actionSteps.map(action => ({
      step: action.step,
      title: action.title,
      description: action.action,
      timeline: action.timeline,
      authority: action.authority,
    })),
    authorityGuidance: analysis.authorityGuidance,
    legalRemedies: analysis.remedies,
    precautions: analysis.precautions,
    officialSources: analysis.applicableSections.map(section => section.officialSource),
  };
}

function metadataFromBody(body: Record<string, unknown>): ComplaintMetadata {
  return {
    incidentDate: typeof body.incidentDate === 'string' ? body.incidentDate : undefined,
    location: typeof body.location === 'string' ? body.location : undefined,
    category: typeof body.category === 'string' ? body.category : undefined,
    evidenceNames: Array.isArray(body.evidenceNames)
      ? body.evidenceNames.filter((value): value is string => typeof value === 'string').slice(0, 20)
      : undefined,
  };
}

router.post('/analyze', authenticateToken, authorizeUser, async (req: AuthenticatedRequest, res: Response) => {
  const complaint = typeof req.body?.complaint === 'string'
    ? req.body.complaint
    : typeof req.body?.text === 'string' ? req.body.text : '';

  if (complaint.trim().length < 10) {
    return res.status(400).json({
      error: 'Complaint text is required',
      message: 'Please provide at least 10 characters describing what happened.',
    });
  }

  try {
    const analysis = analyzeComplaint(complaint, metadataFromBody(req.body));
    const submission = await prisma.submission.create({
      data: {
        inputText: complaint.trim(),
        resultJson: JSON.stringify({ complaint, metadata: metadataFromBody(req.body), analysis }),
        confidence: analysis.confidence,
        userId: req.auth!.user.id,
      },
    });
    return res.status(201).json({
      success: true,
      id: submission.id,
      complaint: complaint.trim(),
      analysis,
      data: responseData(analysis),
    });
  } catch (error) {
    console.error('[Complaint Analysis Error]', error);
    return res.status(500).json({ error: 'Analysis failed', message: 'Unable to save or analyze this complaint.' });
  }
});

router.post('/follow-up', authenticateToken, authorizeUser, async (req: AuthenticatedRequest, res: Response) => {
  const complaint = typeof req.body?.complaint === 'string' ? req.body.complaint : '';
  if (complaint.trim().length < 10) {
    return res.status(400).json({ error: 'Complaint text is required' });
  }
  try {
    const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const answerText = Object.values(answers as Record<string, unknown>).filter(value => typeof value === 'string').join(' ');
    const analysis = analyzeComplaint(`${complaint} ${answerText}`.trim(), metadataFromBody(req.body));
    return res.json({ success: true, analysis });
  } catch (error) {
    console.error('[Complaint Follow-up Error]', error);
    return res.status(500).json({ error: 'Follow-up analysis failed' });
  }
});

router.get('/history', authenticateToken, authorizeUser, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const submissions = await prisma.submission.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, inputText: true, confidence: true, createdAt: true },
    });
    return res.json({ success: true, submissions });
  } catch (error) {
    console.error('[Complaint History Error]', error);
    return res.status(500).json({ error: 'Unable to retrieve complaint history.' });
  }
});

router.get('/analysis/:id', authenticateToken, authorizeUser, async (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Analysis id must be a number' });
  const submission = await prisma.submission.findFirst({ where: { id, userId: req.auth!.user.id } });
  if (!submission) return res.status(404).json({ error: 'Analysis not found' });
  const stored = JSON.parse(submission.resultJson) as { analysis: ReturnType<typeof analyzeComplaint> };
  return res.json({
    success: true,
    id: submission.id,
    createdAt: submission.createdAt,
    analysis: stored.analysis,
    data: responseData(stored.analysis),
  });
});

router.get('/:id/analysis', authenticateToken, authorizeUser, async (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Analysis id must be a number' });
  const submission = await prisma.submission.findFirst({ where: { id, userId: req.auth!.user.id } });
  if (!submission) return res.status(404).json({ error: 'Analysis not found' });
  const stored = JSON.parse(submission.resultJson) as { analysis: ReturnType<typeof analyzeComplaint> };
  return res.json({
    success: true,
    id: submission.id,
    createdAt: submission.createdAt,
    analysis: stored.analysis,
    data: responseData(stored.analysis),
  });
});

router.get('/laws/search', (req: Request, res: Response) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  return res.json({ success: true, query, message: 'Use complaint analysis for fact-based section matching. Unverified keyword-only matches are not returned.' });
});

router.get('/laws', (_req, res) => res.json({ success: true, laws: [
  { act: 'Bharatiya Nyaya Sanhita, 2023', source: 'https://www.indiacode.nic.in/' },
  { act: 'Consumer Protection Act, 2019', source: 'https://www.indiacode.nic.in/handle/123456789/15256' },
  { act: 'Information Technology Act, 2000', source: 'https://www.indiacode.nic.in/' },
] }));

router.get('/legal-authorities', (_req, res) => res.json({ success: true, authorities: [
  { name: 'Local police station', source: 'https://digitalpolice.gov.in/' },
  { name: 'National Cyber Crime Reporting Portal', source: 'https://www.cybercrime.gov.in/' },
  { name: 'National Consumer Helpline', source: 'https://consumerhelpline.gov.in/' },
  { name: 'NALSA legal aid', source: 'https://nalsa.gov.in/' },
] }));

router.get('/legal-remedies', (_req, res) => res.json({ success: true, remedies: [
  'Police complaint or FIR where the facts disclose an offence',
  'Consumer or civil complaint for service failure, loss or breach',
  'Legal aid through the District Legal Services Authority',
] }));

export default router;
