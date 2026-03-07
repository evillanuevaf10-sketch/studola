-- Fix missing topic descriptions for topics seeded without descriptions
-- Topics 30040-30045 were inserted without description fields

UPDATE topics SET description = 'Explore how the nervous system detects and interprets sensory information, including vision, hearing, taste, smell, and touch. Covers signal transduction, receptor types, and perceptual processing.' 
WHERE id = 30040 AND (description IS NULL OR description = '');

UPDATE topics SET description = 'Deep dive into the CARS section with timed passage practice and strategic approaches. Covers pacing, passage mapping, question type recognition, and process of elimination.'
WHERE id = 30041 AND (description IS NULL OR description = '');

UPDATE topics SET description = 'Comprehensive coverage of the digestive, immune, and reproductive systems. Includes digestion and absorption, immune cell types and responses, and reproductive physiology.'
WHERE id = 30042 AND (description IS NULL OR description = '');

UPDATE topics SET description = 'Mid-phase CARS review focusing on strategy consolidation. Covers advanced passage mapping, trap answer identification, mixed question sets, and timing optimization.'
WHERE id = 30044 AND (description IS NULL OR description = '');

UPDATE topics SET description = 'Continued timed CARS practice with emphasis on applying all learned strategies under exam conditions. Builds speed, accuracy, and confidence for the real MCAT.'
WHERE id = 30045 AND (description IS NULL OR description = '');

-- Also fix topics that may have been auto-generated with bad descriptions
-- Check for topics where description equals name (a sign of bad auto-generation)
UPDATE topics SET description = 'Comprehensive cross-topic integration review covering all major MCAT subjects from weeks 1-7. Synthesizes connections between biology, chemistry, physics, psychology, and CARS.'
WHERE name = 'MCAT Weeks 1-7 Cross-Topic Integration Review' AND (description IS NULL OR description = name OR description LIKE '%MCAT Weeks%MCAT Weeks%');

UPDATE topics SET description = 'Advanced genetics covering population genetics, Hardy-Weinberg equilibrium, genetic diversity mechanisms, mutations, and evolutionary forces that shape genetic variation.'
WHERE name = 'Genetics & Genetic Diversity' AND (description IS NULL OR description = name OR description LIKE '%Genetics%Genetic Diversity%');
