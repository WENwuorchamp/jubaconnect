import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { validate } from '../../middleware/validate';

export const aiRouter = Router();

const chatSchema = z.object({
  body: z.object({
    message: z.string().trim().min(2).max(1000),
    language: z.enum(['en', 'ar', 'juba_ar']).default('en'),
  }),
});

/**
 * POST /api/v1/ai/chat
 * Database-grounded Juba AI Assistant (RAG).
 * Searches real PostgreSQL tables (Services, Businesses, Events, Jobs, Institutions, Emergency)
 * and never invents businesses, prices, hours, or emergency numbers.
 */
aiRouter.post(
  '/chat',
  validate(chatSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawMessage = String(req.body.message);
      const language = req.body.language as 'en' | 'ar' | 'juba_ar';

      const stopWords = new Set([
        'where', 'can', 'i', 'find', 'a', 'an', 'the', 'in', 'juba', 'near', 'me',
        'good', 'best', 'affordable', 'help', 'please', 'need', 'looking', 'for',
        'to', 'is', 'are', 'available', 'today', 'what', 'how', 'do', 'my',
      ]);

      const keywords = rawMessage
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !stopWords.has(w))
        .slice(0, 4);

      const searchTerm = keywords[0] || rawMessage.trim();

      const [services, events, jobs, institutions, emergency] = await Promise.all([
        prisma.service.findMany({
          where: {
            isActive: true,
            OR: [
              { title: { contains: searchTerm, mode: 'insensitive' } },
              { summary: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
              { category: { name: { contains: searchTerm, mode: 'insensitive' } } },
              { business: { name: { contains: searchTerm, mode: 'insensitive' } } },
              { location: { neighbourhood: { name: { contains: searchTerm, mode: 'insensitive' } } } },
            ],
          },
          orderBy: [{ isDemo: 'asc' }, { averageRating: 'desc' }],
          take: 5,
          include: {
            category: { select: { name: true, slug: true } },
            business: { select: { name: true, slug: true, verificationStatus: true, isDemo: true } },
            location: { select: { addressLine: true, neighbourhood: { select: { name: true } } } },
          },
        }),
        prisma.event.findMany({
          where: {
            isPublished: true,
            OR: [
              { title: { contains: searchTerm, mode: 'insensitive' } },
              { category: { contains: searchTerm, mode: 'insensitive' } },
            ],
          },
          take: 3,
        }),
        prisma.jobListing.findMany({
          where: {
            isActive: true,
            OR: [
              { title: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
            ],
          },
          take: 3,
          include: { business: { select: { name: true } } },
        }),
        prisma.governmentInstitution.findMany({
          where: {
            OR: [
              { name: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
              { serviceRequirements: { contains: searchTerm, mode: 'insensitive' } },
            ],
          },
          take: 2,
        }),
        /emergency|police|ambulance|fire|hospital|accident/i.test(rawMessage)
          ? prisma.emergencyContact.findMany({
              where: { isPublished: true },
              orderBy: { displayOrder: 'asc' },
              take: 4,
            })
          : Promise.resolve([]),
      ]);

      const totalFound =
        services.length + events.length + jobs.length + institutions.length + emergency.length;

      let usedProvider: string = env.AI_PROVIDER;
      let reply = '';

      // Optional Gemini RAG synthesis (grounded strictly in PostgreSQL records returned above)
      if (env.AI_PROVIDER === 'gemini' && env.AI_API_KEY && env.NODE_ENV !== 'test') {
        try {
          const model = env.AI_MODEL || 'gemini-2.0-flash';
          const contextSnapshot = JSON.stringify({
            services: services.map((s) => ({
              title: s.title,
              category: s.category.name,
              business: s.business?.name,
              neighbourhood: s.location?.neighbourhood?.name,
              price: s.priceAmount,
              currency: s.currency,
              isDemo: s.isDemo,
            })),
            events: events.map((e) => ({ title: e.title, venue: e.venueName, startAt: e.startAt })),
            jobs: jobs.map((j) => ({ title: j.title, business: j.business.name })),
            institutions: institutions.map((i) => ({ name: i.name, address: i.verifiedAddress })),
            emergency: emergency.map((em) => ({
              serviceName: em.serviceName,
              phone: em.verificationStatus === 'VERIFIED' ? em.phoneNumber : 'Pending Admin Verification',
            })),
          });

          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.AI_API_KEY)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `You are JubaConnect Smart City Assistant for Juba, South Sudan. Answer in language "${language}" concisely (max 3 sentences). STRICT RULE: Use ONLY the verified database records below. NEVER invent businesses, prices, coordinates, or emergency phone numbers. If records are empty, say so clearly.\n\nUser Question: ${rawMessage}\nDatabase Records: ${contextSnapshot}`,
                      },
                    ],
                  },
                ],
              }),
            }
          );

          if (geminiRes.ok) {
            const gJson = (await geminiRes.json()) as {
              candidates?: { content?: { parts?: { text?: string }[] } }[];
            };
            const text = gJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (text) reply = text;
          }
        } catch {
          usedProvider = 'local_db';
        }
      }

      if (!reply) {
        usedProvider = 'local_db';
        if (totalFound === 0) {
          reply =
            language === 'ar'
              ? `لم أجد نتائج مطابقة لـ "${rawMessage}" في قاعدة بيانات جوبا كونكت حالياً. يرجى تصفح الدليل الكامل أو تجربة كلمات مثل مستشفى، فندق، تاكسي، أو مطعم.`
              : language === 'juba_ar'
              ? `Ma ligo haga bitashbih "${rawMessage}" fi JubaConnect hassa. Fattish fi kulu khidma aw jarib kalima tani zai hotel, taxi, aw hospital.`
              : `I did not find verified records matching "${rawMessage}" in the JubaConnect database yet. Try exploring all 25 categories or searching keywords like "hospital", "hotel", "taxi", "restaurant", or "plumber".`;
        } else {
          const parts: string[] = [];
          if (services.length > 0) parts.push(`${services.length} service(s)`);
          if (events.length > 0) parts.push(`${events.length} event(s)`);
          if (jobs.length > 0) parts.push(`${jobs.length} job(s)`);
          if (institutions.length > 0) parts.push(`${institutions.length} civic office(s)`);
          if (emergency.length > 0) parts.push(`${emergency.length} emergency directory entry/entries`);

          reply = `Based strictly on JubaConnect's live PostgreSQL database, I found ${parts.join(', ')} matching "${rawMessage}". Click any result below to view verified details or book directly.`;
        }
      }

      res.json({
        success: true,
        data: {
          provider: usedProvider,
          groundedInDatabase: true,
          reply,
          matches: {
            services,
            events,
            jobs,
            institutions,
            emergency,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);
