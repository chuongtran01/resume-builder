/**
 * Unit tests for AI Resume Enhancement Service
 */

import {
  enhanceResume,
  modifyResume,
  reviewResume,
  TruthfulnessError,
} from '../../src/services/aiResumeEnhancementService';
import type { Resume } from '../../src/types/resume.types';
import type {
  ReviewResponse,
  AIResponse,
  ReviewResult,
  ResumeAIClient,
} from '../../src/services/ai/ai.types';
import type { ParsedJobDescription } from '../../src/types/job.types';
import type { EnhancementOptions } from '../../src/types/enhancement.types';

// Mock dependencies
jest.mock('../../src/services/atsValidator', () => ({
  validateAtsCompliance: jest.fn(),
}));

import { validateAtsCompliance } from '../../src/services/atsValidator';

function createTestWorkflow(aiClient: ResumeAIClient) {
  return {
    enhanceResume: (
      resume: Resume,
      jobDescription: string,
      options?: EnhancementOptions
    ) => enhanceResume({ resume, jobDescription, options, aiClient }),
    reviewResume: (
      resume: Resume,
      jobDescription: string,
      options?: EnhancementOptions
    ) => reviewResume({ resume, jobDescription, options, aiClient }),
    modifyResume: (
      resume: Resume,
      reviewResult: ReviewResult,
      parsedJob: ParsedJobDescription,
      options?: EnhancementOptions
    ) => modifyResume({ resume, reviewResult, parsedJob, options, aiClient }),
  };
}

describe('AIResumeEnhancementService', () => {
  const sampleResume: Resume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1 123-456-7890',
      location: 'San Francisco, CA',
    },
    summary: 'Experienced software engineer',
    experience: [
      {
        company: 'Tech Corp',
        role: 'Senior Software Engineer',
        startDate: '2020-01',
        endDate: 'Present',
        location: 'Remote',
        bulletPoints: [
          'Built scalable web applications',
          'Led team of 4 engineers',
        ],
      },
    ],
    skills: {
      categories: [
        {
          name: 'Programming Languages',
          items: ['JavaScript', 'TypeScript', 'Python', 'React'],
        },
      ],
    },
  };

  const sampleJobDescription = `
    Position: Senior Software Engineer
    Requirements: React, TypeScript, Node.js
  `;

  const sampleParsedJob: ParsedJobDescription = {
    keywords: ['React', 'TypeScript', 'Node.js'],
    requiredSkills: ['JavaScript', 'React'],
    preferredSkills: ['Node.js'],
    requirements: [],
  };

  const sampleReviewResult: ReviewResult = {
    strengths: ['Strong technical background'],
    weaknesses: ['Missing some keywords'],
    opportunities: ['Add more metrics'],
    prioritizedActions: [
      {
        type: 'rewrite',
        section: 'bulletPoints',
        priority: 'high',
        reason: 'Include React and TypeScript keywords',
      },
    ],
    confidence: 0.8,
  };

  const sampleReviewResponse: ReviewResponse = {
    reviewResult: sampleReviewResult,
    tokensUsed: 500,
    cost: 0.001,
  };

  const sampleAIResponse: AIResponse = {
    enhancedResume: {
      ...sampleResume,
      experience: [
        {
          company: sampleResume.experience[0]!.company,
          role: sampleResume.experience[0]!.role,
          startDate: sampleResume.experience[0]!.startDate,
          endDate: sampleResume.experience[0]!.endDate,
          location: sampleResume.experience[0]!.location,
          bulletPoints: [
            'Built scalable React and TypeScript web applications',
            'Led team of 4 engineers using Node.js',
          ],
        },
      ],
    },
    improvements: [
      {
        type: 'bulletPoint',
        section: 'experience[0].bulletPoints[0]',
        original: 'Built scalable web applications',
        suggested: 'Built scalable React and TypeScript web applications',
        reason: 'Added relevant keywords',
        confidence: 0.9,
      },
    ],
    reasoning: 'Enhanced bullet points to include job-relevant keywords',
    confidence: 0.85,
    tokensUsed: 1000,
    cost: 0.002,
  };

  let mockAIProvider: jest.Mocked<ResumeAIClient>;

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock AI Provider
    mockAIProvider = {
      parseJobDescription: jest.fn().mockResolvedValue(sampleParsedJob),
      reviewResume: jest.fn(),
      modifyResume: jest.fn(),
    } as jest.Mocked<ResumeAIClient>;

    // Mock ATS validator
    (validateAtsCompliance as jest.Mock).mockReturnValue({ score: 75 });
  });

  describe('enhanceResume', () => {
    it('should enhance resume using the functional API', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const result = await enhanceResume({
        resume: sampleResume,
        jobDescription: sampleJobDescription,
        aiClient: mockAIProvider,
      });

      expect(result.originalResume).toEqual(sampleResume);
      expect(result.enhancedResume).toBeDefined();
      expect(mockAIProvider.reviewResume).toHaveBeenCalled();
      expect(mockAIProvider.modifyResume).toHaveBeenCalled();
    });

    it('should enhance resume using AI client', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.enhanceResume(sampleResume, sampleJobDescription);

      expect(result).toBeDefined();
      expect(result.originalResume).toEqual(sampleResume);
      expect(result.enhancedResume).toBeDefined();
      expect(result.improvements).toBeDefined();
      expect(result.atsScore).toBeDefined();
      expect(mockAIProvider.reviewResume).toHaveBeenCalled();
      expect(mockAIProvider.modifyResume).toHaveBeenCalled();
    });

    it('should throw error when AI client fails', async () => {
      mockAIProvider.reviewResume.mockRejectedValue(new Error('API Error'));

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.enhanceResume(sampleResume, sampleJobDescription)
      ).rejects.toThrow('API Error');
    });

    it('should pass options to enhancement process', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const options: EnhancementOptions = {
        focusAreas: ['bulletPoints'],
        tone: 'professional',
      };

      const service = createTestWorkflow(mockAIProvider);
      await service.enhanceResume(sampleResume, sampleJobDescription, options);

      expect(mockAIProvider.reviewResume).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.any(Object),
        })
      );
    });
  });

  describe('reviewResume', () => {
    it('should review resume using the functional API', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);

      const result = await reviewResume({
        resume: sampleResume,
        jobDescription: sampleJobDescription,
        aiClient: mockAIProvider,
      });

      expect(result).toEqual(sampleReviewResult);
      expect(mockAIProvider.reviewResume).toHaveBeenCalled();
    });

    it('should review resume and return ReviewResult', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.reviewResume(sampleResume, sampleJobDescription);

      expect(result).toBeDefined();
      expect(result.strengths).toBeDefined();
      expect(result.weaknesses).toBeDefined();
      expect(result.opportunities).toBeDefined();
      expect(result.prioritizedActions).toBeDefined();
      expect(result.confidence).toBeDefined();
      expect(mockAIProvider.reviewResume).toHaveBeenCalled();
    });

    it('should throw error when review fails', async () => {
      mockAIProvider.reviewResume.mockRejectedValue(new Error('Review failed'));

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.reviewResume(sampleResume, sampleJobDescription)
      ).rejects.toThrow('Review failed');
    });

    it('should parse job description before review', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);

      const service = createTestWorkflow(mockAIProvider);
      await service.reviewResume(sampleResume, sampleJobDescription);

      expect(mockAIProvider.parseJobDescription).toHaveBeenCalledWith(sampleJobDescription);
    });

    it('should throw error when review response is invalid', async () => {
      mockAIProvider.reviewResume.mockResolvedValue({} as ReviewResponse);

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.reviewResume(sampleResume, sampleJobDescription)
      ).rejects.toThrow('Invalid review response structure');
    });
  });

  describe('job parsing', () => {
    it('propagates a job parsing failure instead of degrading silently', async () => {
      mockAIProvider.parseJobDescription.mockRejectedValue(new Error('parse failed'));

      await expect(
        enhanceResume({ resume: sampleResume, jobDescription: sampleJobDescription, aiClient: mockAIProvider })
      ).rejects.toThrow('parse failed');
      expect(mockAIProvider.reviewResume).not.toHaveBeenCalled();
    });

    it('parses the job once per enhancement', async () => {
      mockAIProvider.reviewResume.mockResolvedValue(sampleReviewResponse);
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      await enhanceResume({ resume: sampleResume, jobDescription: sampleJobDescription, aiClient: mockAIProvider });

      expect(mockAIProvider.parseJobDescription).toHaveBeenCalledTimes(1);
    });
  });

  describe('modifyResume', () => {
    it('should modify resume using the functional API', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const result = await modifyResume({
        resume: sampleResume,
        reviewResult: sampleReviewResult,
        parsedJob: sampleParsedJob,
        aiClient: mockAIProvider,
      });

      expect(result.originalResume).toEqual(sampleResume);
      expect(result.enhancedResume).toBeDefined();
      expect(mockAIProvider.modifyResume).toHaveBeenCalled();
    });

    it('should modify resume based on review result', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result).toBeDefined();
      expect(result.originalResume).toEqual(sampleResume);
      expect(result.enhancedResume).toBeDefined();
      expect(result.improvements).toBeDefined();
      expect(mockAIProvider.modifyResume).toHaveBeenCalled();
    });

    describe('truthfulness guard', () => {
      const fabricated = (): AIResponse => ({
        ...sampleAIResponse,
        enhancedResume: {
          ...sampleResume,
          experience: [
            {
              ...sampleResume.experience[0]!,
              bulletPoints: ['Built Java services with microservices and Kafka', 'Led team of 4 engineers'],
            },
          ],
        },
      });

      it('retries with violations as feedback and accepts a truthful second attempt', async () => {
        mockAIProvider.modifyResume
          .mockResolvedValueOnce(fabricated())
          .mockResolvedValueOnce(sampleAIResponse);

        const result = await modifyResume({
          resume: sampleResume,
          reviewResult: sampleReviewResult,
          parsedJob: sampleParsedJob,
          aiClient: mockAIProvider,
        });

        expect(result.enhancedResume).toBeDefined();
        expect(mockAIProvider.modifyResume).toHaveBeenCalledTimes(2);
        const retryRequest = mockAIProvider.modifyResume.mock.calls[1]![0];
        expect(retryRequest.validationFeedback?.join(' ')).toMatch(/microservice/i);
      });

      it('throws TruthfulnessError when the retry is still fabricated', async () => {
        mockAIProvider.modifyResume.mockResolvedValue(fabricated());

        await expect(
          modifyResume({
            resume: sampleResume,
            reviewResult: sampleReviewResult,
            parsedJob: sampleParsedJob,
            aiClient: mockAIProvider,
          })
        ).rejects.toBeInstanceOf(TruthfulnessError);
        expect(mockAIProvider.modifyResume).toHaveBeenCalledTimes(2);
      });
    });

    it('should throw error when modification fails', async () => {
      mockAIProvider.modifyResume.mockRejectedValue(new Error('Modification failed'));

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.modifyResume(sampleResume, sampleReviewResult, sampleParsedJob)
      ).rejects.toThrow('Modification failed');
    });

    it('should throw error when modification response is invalid', async () => {
      mockAIProvider.modifyResume.mockResolvedValue({
        enhancedResume: sampleAIResponse.enhancedResume,
      } as AIResponse);

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.modifyResume(sampleResume, sampleReviewResult, sampleParsedJob)
      ).rejects.toThrow('Invalid modification response structure');
    });

    it('should track changes between original and enhanced resume', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.improvements.length).toBeGreaterThan(0);
    });

    it('should calculate ATS scores', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);
      (validateAtsCompliance as jest.Mock)
        .mockReturnValueOnce({ score: 70 }) // Before
        .mockReturnValueOnce({ score: 80 }); // After

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.atsScore).toBeDefined();
      expect(result.atsScore.before).toBe(70);
      expect(result.atsScore.after).toBe(80);
      expect(result.atsScore.improvement).toBe(10);
    });

    it('should generate keyword suggestions', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.keywordSuggestions).toBeDefined();
      expect(Array.isArray(result.keywordSuggestions)).toBe(true);
    });

    it('should identify missing skills', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const jobWithMissingSkills: ParsedJobDescription = {
        ...sampleParsedJob,
        requiredSkills: ['JavaScript', 'React', 'Vue.js'], // Vue.js not in resume
      };

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        jobWithMissingSkills
      );

      expect(result.missingSkills).toBeDefined();
      expect(Array.isArray(result.missingSkills)).toBe(true);
    });

    it('should generate recommendations', async () => {
      mockAIProvider.modifyResume.mockResolvedValue(sampleAIResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.recommendations).toBeDefined();
      expect(Array.isArray(result.recommendations)).toBe(true);
    });
  });

  describe('Change Tracking', () => {
    it('should track bullet point changes', async () => {
      const enhancedResume: Resume = {
        ...sampleResume,
        experience: [
          {
            company: sampleResume.experience[0]!.company,
            role: sampleResume.experience[0]!.role,
            startDate: sampleResume.experience[0]!.startDate,
            endDate: sampleResume.experience[0]!.endDate,
            location: sampleResume.experience[0]!.location,
            bulletPoints: [
              'Built scalable React web applications', // Changed
              'Led team of 4 engineers', // Same
            ],
          },
        ],
      };

      const aiResponse: AIResponse = {
        ...sampleAIResponse,
        enhancedResume,
      };

      mockAIProvider.modifyResume.mockResolvedValue(aiResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.improvements.length).toBeGreaterThan(0);
      const bulletPointImprovement = result.improvements.find(
        (imp: { type: string }) => imp.type === 'bulletPoint'
      );
      expect(bulletPointImprovement).toBeDefined();
    });

    it('should track skills changes', async () => {
      const enhancedResume: Resume = {
        ...sampleResume,
        skills: {
          categories: [
            {
              name: 'Programming Languages',
              items: ['TypeScript', 'JavaScript', 'Python'], // Reordered
            },
          ],
        },
      };

      const aiResponse: AIResponse = {
        ...sampleAIResponse,
        enhancedResume,
      };

      mockAIProvider.modifyResume.mockResolvedValue(aiResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.improvements).toBeDefined();
    });

    it('should track summary changes', async () => {
      const firstExp = sampleResume.experience[0]!;
      const enhancedResume: Resume = {
        ...sampleResume,
        experience: [
          {
            company: firstExp.company,
            role: firstExp.role,
            startDate: firstExp.startDate,
            endDate: firstExp.endDate,
            location: firstExp.location,
            bulletPoints: firstExp.bulletPoints,
          },
        ],
        summary: 'Experienced software engineer with React and TypeScript expertise',
      };

      const aiResponse: AIResponse = {
        ...sampleAIResponse,
        enhancedResume,
        improvements: [
          {
            type: 'summary',
            section: 'summary',
            original: sampleResume.summary || '',
            suggested: enhancedResume.summary || '',
            reason: 'Enhanced summary with keywords',
            confidence: 0.9,
          },
        ],
      };

      mockAIProvider.modifyResume.mockResolvedValue(aiResponse);

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        sampleResume,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result.improvements).toBeDefined();
      const summaryImprovement = result.improvements.find((imp: { type: string }) => imp.type === 'summary');
      expect(summaryImprovement).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid review response structure', async () => {
      const invalidResponse: ReviewResponse = {
        reviewResult: {
          strengths: 'not an array' as unknown as string[],
          weaknesses: [],
          opportunities: [],
          prioritizedActions: [],
          confidence: 0.8,
        },
      };

      mockAIProvider.reviewResume.mockResolvedValue(invalidResponse);

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.reviewResume(sampleResume, sampleJobDescription)
      ).rejects.toThrow('Invalid review result structure');
    });

    it('should handle invalid modification response structure', async () => {
      const invalidResponse: AIResponse = {
        enhancedResume: null as unknown as Resume,
        improvements: [],
      };

      mockAIProvider.modifyResume.mockResolvedValue(invalidResponse);

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.modifyResume(sampleResume, sampleReviewResult, sampleParsedJob)
      ).rejects.toThrow('Invalid enhanced resume structure');
    });

    it('should handle missing resume fields in enhanced resume', async () => {
      const invalidResponse: AIResponse = {
        enhancedResume: {
          personalInfo: sampleResume.personalInfo,
          // Missing experience
        } as Resume,
        improvements: [],
      };

      mockAIProvider.modifyResume.mockResolvedValue(invalidResponse);

      const service = createTestWorkflow(mockAIProvider);
      await expect(
        service.modifyResume(sampleResume, sampleReviewResult, sampleParsedJob)
      ).rejects.toThrow('Invalid enhanced resume structure');
    });
  });

  describe('Skills Handling', () => {
    it('should handle resume without skills', async () => {
      const resumeWithoutSkills: Resume = {
        ...sampleResume,
        skills: undefined,
      };

      mockAIProvider.modifyResume.mockResolvedValue({
        ...sampleAIResponse,
        enhancedResume: resumeWithoutSkills,
      });

      const service = createTestWorkflow(mockAIProvider);
      const result = await service.modifyResume(
        resumeWithoutSkills,
        sampleReviewResult,
        sampleParsedJob
      );

      expect(result).toBeDefined();
      expect(result.missingSkills).toBeDefined();
    });

  });
});
