const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Load data
const questionsDir = path.join(__dirname, '../data/questions');
const conceptsDir = path.join(__dirname, '../data/concepts');
const languagesDir = path.join(__dirname, '../data/languages');

let questions = {};
let concepts = {};
let languages = {};

function loadJSONFiles(directory, target) {
  try {
    const files = fs.readdirSync(directory);
    files.forEach(file => {
      if (file.endsWith('.json')) {
        const filePath = path.join(directory, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        Object.assign(target, data);
      }
    });
  } catch (err) {
    console.log(`Warning: Could not load files from ${directory}:`, err.message);
  }
}

loadJSONFiles(questionsDir, questions);
loadJSONFiles(conceptsDir, concepts);
loadJSONFiles(languagesDir, languages);

// Misconception Detection Engine
class MisconceptionDetector {
  static analyzeAnswer(questionId, studentAnswer) {
    const question = questions[questionId];
    if (!question) return { error: 'Question not found' };

    const normalizedAnswer = studentAnswer.toLowerCase().trim();
    const result = {
      questionId,
      studentAnswer,
      questionText: question.questionText,
      misconceptionType: 'UNKNOWN',
      confidence: 0,
      correctKeywords: [],
      missingKeywords: [],
      extraneousKeywords: [],
      feedback: '',
      explanation: '',
      storyExplanation: '',
      visualSuggestion: '',
      discussionPrompt: '',
      score: 0,
      concept: question.concept
    };

    // Check for correct keywords
    const correctKeywords = question.correctKeywords || [];
    const partialKeywords = question.partialKeywords || [];
    const wrongKeywords = question.wrongKeywords || [];
    const roteMemoKeywords = question.roteMemoKeywords || [];

    let matchedCorrect = 0;
    let matchedPartial = 0;
    let matchedWrong = 0;
    let matchedRote = 0;

    correctKeywords.forEach(keyword => {
      if (normalizedAnswer.includes(keyword.toLowerCase())) {
        matchedCorrect++;
        result.correctKeywords.push(keyword);
      }
    });

    partialKeywords.forEach(keyword => {
      if (normalizedAnswer.includes(keyword.toLowerCase())) {
        matchedPartial++;
        result.missingKeywords.push(keyword);
      }
    });

    wrongKeywords.forEach(keyword => {
      if (normalizedAnswer.includes(keyword.toLowerCase())) {
        matchedWrong++;
        result.extraneousKeywords.push(keyword);
      }
    });

    roteMemoKeywords.forEach(keyword => {
      if (normalizedAnswer.includes(keyword.toLowerCase())) {
        matchedRote++;
      }
    });

    // Classify misconception
    if (matchedCorrect === correctKeywords.length && matchedWrong === 0) {
      result.misconceptionType = 'CORRECT';
      result.confidence = 100;
      result.score = 100;
    } else if (matchedWrong > 0) {
      result.misconceptionType = 'CONCEPTUAL_ERROR';
      result.confidence = Math.min(90, 50 + (matchedWrong * 10));
      result.score = Math.max(0, 50 - (matchedWrong * 15));
    } else if (matchedCorrect > 0 && matchedCorrect < correctKeywords.length) {
      result.misconceptionType = 'PARTIAL_UNDERSTANDING';
      result.confidence = 80;
      result.score = Math.round((matchedCorrect / correctKeywords.length) * 70);
    } else if (matchedRote > 0) {
      result.misconceptionType = 'ROTE_MEMORIZATION';
      result.confidence = 70;
      result.score = 40;
    } else if (studentAnswer.length < 10) {
      result.misconceptionType = 'IRRELEVANT_GUESSING';
      result.confidence = 75;
      result.score = 10;
    } else {
      result.misconceptionType = 'PARTIAL_UNDERSTANDING';
      result.confidence = 50;
      result.score = 30;
    }

    // Generate feedback
    result.feedback = this.generateFeedback(result.misconceptionType, question);
    result.explanation = this.generateExplanation(result.misconceptionType, question);
    result.storyExplanation = this.generateStoryExplanation(question);
    result.visualSuggestion = this.generateVisualSuggestion(question);
    result.discussionPrompt = this.generateDiscussionPrompt(question);

    return result;
  }

  static generateFeedback(misconceptionType, question) {
    const feedbacks = {
      'CORRECT': `Excellent! Your answer demonstrates a solid understanding of ${question.concept}.`,
      'CONCEPTUAL_ERROR': `I notice there's a misunderstanding in your concept. Let me help clarify.`,
      'PARTIAL_UNDERSTANDING': `You're on the right track! Let me help fill in the missing pieces.`,
      'ROTE_MEMORIZATION': `You've memorized part of it, but let's ensure you truly understand the concept.`,
      'IRRELEVANT_GUESSING': `Your answer seems off-track. Let's explore this concept step by step.`
    };
    return feedbacks[misconceptionType] || 'Let me help you understand this better.';
  }

  static generateExplanation(misconceptionType, question) {
    return question.explanations?.[misconceptionType] || 
      `Here's how ${question.concept} works:\n\n${question.simpleExplanation || 'Let me explain this concept...'}`;
  }

  static generateStoryExplanation(question) {
    if (!question) return "Let me tell you a story about this concept...";
    // If the question has a specific concept like 'photosynthesis' that we have a hardcoded story for, use it.
    // Otherwise, generate a dynamic story based on the context.
    const concept = question.concept || '';
    const stories = {
      'photosynthesis': 'Imagine leaves as tiny solar panels! Just like solar panels convert sunlight into electricity, leaves convert sunlight into food for the plant. The green chlorophyll acts like a solar panel collector.',
      'gravity': 'Think of gravity as an invisible rope that connects everything to Earth. It\'s not pushing you down; it\'s pulling everything toward Earth\'s center, like a magnet pulls metal.',
      'respiration': 'Your cells are like tiny power plants. They take glucose (fuel) and oxygen (air), burn them together safely, and create energy. The waste product is carbon dioxide, which you breathe out.',
      'atom': 'Imagine an atom like a mini solar system! The nucleus (like the sun) is at the center with protons and neutrons. Electrons (like planets) orbit around it in shells.',
      'ecosystem': 'An ecosystem is like a family where everyone has a role. Plants are the providers, animals are the consumers, and decomposers are the recyclers. Everyone depends on each other.'
    };
    
    if (stories[concept.toLowerCase()]) return stories[concept.toLowerCase()];
    
    // Dynamic story generation for our new curriculum
    const subject = question.subject || "this topic";
    const context = question.context || "the text";
    return `Imagine a real-world scenario where ${context.toLowerCase()} This helps us understand why the correct answer makes perfect sense, especially when studying ${subject}!`;
  }

  static generateVisualSuggestion(question) {
    if (!question) return "Educational illustration";
    const concept = question.concept || '';
    const visuals = {
      'photosynthesis': 'A colorful educational illustration showing how plants convert sunlight into food through photosynthesis, with arrows and labels',
      'gravity': 'A clear diagram showing Earth with objects falling toward it, demonstrating the force of gravity',
      'respiration': 'An educational diagram of a cell showing how glucose and oxygen produce energy through cellular respiration',
      'atom': 'A beautiful scientific illustration of an atom with nucleus and electrons orbiting in shells',
      'ecosystem': 'A vibrant ecosystem showing plants, animals, and the food chain relationship'
    };
    
    if (visuals[concept.toLowerCase()]) return visuals[concept.toLowerCase()];
    
    // Dynamic visual prompt for AI generation
    return `Educational illustration showing: ${question.context}`;
  }

  static generateDiscussionPrompt(question) {
    if (!question) return "How would you explain this to someone who\'s never heard of it?";
    const concept = question.concept || '';
    const prompts = {
      'photosynthesis': 'Can you explain to a friend why plants need both sunlight AND water? What would happen if one was missing?',
      'gravity': 'Why do you think astronauts float in space? How is that different from Earth\'s gravity?',
      'respiration': 'Why do athletes breathe faster when exercising? What do their cells need more of?',
      'atom': 'If atoms are mostly empty space, why don\'t we fall through our chairs?',
      'ecosystem': 'What would happen to an ecosystem if all the bees disappeared? Why?'
    };
    
    if (prompts[concept.toLowerCase()]) return prompts[concept.toLowerCase()];
    
    // Dynamic discussion prompt
    return `How would you explain the concept of "${question.context}" to a classmate? What real-world example could you use?`;
  }
}

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is running', questionsLoaded: Object.keys(questions).length });
});

app.get('/api/questions', (req, res) => {
  res.json(questions);
});

app.get('/api/questions/:id', (req, res) => {
  const question = questions[req.params.id];
  if (question) {
    res.json(question);
  } else {
    res.status(404).json({ error: 'Question not found' });
  }
});

app.post('/api/analyze', (req, res) => {
  const { questionId, studentAnswer, language = 'en' } = req.body;

  if (!questionId || !studentAnswer) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const analysis = MisconceptionDetector.analyzeAnswer(questionId, studentAnswer);
  res.json(analysis);
});

app.get('/api/concepts', (req, res) => {
  res.json(concepts);
});

app.get('/api/languages', (req, res) => {
  res.json(languages);
});

// AI Chat endpoint
app.post('/api/ai-chat', (req, res) => {
  const { message, context, language = 'en' } = req.body;
  
  // Simple AI response based on context
  const responses = {
    en: {
      default: "I'm here to help you understand this concept better. Can you ask a specific question?",
      explain: `Let me explain the concept: ${context?.concept || 'this topic'}. ${context?.explanation || ''}`,
      clarify: "Could you tell me what specific part you'd like me to clarify?",
      example: `Here's an example related to ${context?.concept || 'this topic'}: ${context?.simpleExplanation || ''}`
    },
    kannada: {
      default: "ನಾನು ಈ ಪರಿಕಲ್ಪನೆಯನ್ನು ಉತ್ತಮವಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳಲು ಸಹಾಯ ಮಾಡುತ್ತಿದ್ದೇನೆ. ನೀವು ನಿರ್ದಿಷ್ಟ ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಬಹುದೇ?",
      explain: `ಈ ಪರಿಕಲ್ಪನೆಯನ್ನು ವಿವರಿಸುತ್ತೇನೆ: ${context?.concept || 'ಈ ವಿಷಯ'}`,
      clarify: "ಯಾವ ನಿರ್ದಿಷ್ಟ ಭಾಗವನ್ನು ಸ್ಪಷ್ಟಪಡಿಸಬೇಕೆಂದು ಹೇಳಬಹುದೇ?",
      example: `ಈ ಪರಿಕಲ್ಪನೆಗೆ ಉದಾಹರಣೆ: ${context?.simpleExplanation || ''}`
    },
    hindi: {
      default: "मैं इस अवधारणा को बेहतर समझने में आपकी मदद करने के लिए हूं। क्या आप कोई विशिष्ट प्रश्न पूछ सकते हैं?",
      explain: `मैं इस अवधारणा को समझाता हूं: ${context?.concept || 'यह विषय'}`,
      clarify: "क्या आप बता सकते हैं कि किस विशिष्ट भाग को स्पष्ट करना चाहते हैं?",
      example: `इस अवधारणा का उदाहरण: ${context?.simpleExplanation || ''}`
    }
  };
  
  const langResponses = responses[language] || responses.en;
  let response = langResponses.default;
  
  if (message.toLowerCase().includes('explain') || message.toLowerCase().includes('what is')) {
    response = langResponses.explain;
  } else if (message.toLowerCase().includes('clarify') || message.toLowerCase().includes('more')) {
    response = langResponses.clarify;
  } else if (message.toLowerCase().includes('example')) {
    response = langResponses.example;
  }
  
  res.json({ response });
});

// AI Image Generation endpoint
app.post('/api/generate-image', (req, res) => {
  const { concept, language = 'en' } = req.body;
  
  // Using a placeholder image service - in production, you'd use DALL-E or similar
  const imagePrompts = {
    photosynthesis: "A colorful educational illustration showing how plants convert sunlight into food through photosynthesis, with arrows and labels",
    gravity: "A clear diagram showing Earth with objects falling toward it, demonstrating the force of gravity",
    respiration: "An educational diagram of a cell showing how glucose and oxygen produce energy through cellular respiration",
    atom: "A beautiful scientific illustration of an atom with nucleus and electrons orbiting in shells",
    ecosystem: "A vibrant ecosystem showing plants, animals, and the food chain relationship"
  };
  
  const prompt = imagePrompts[concept.toLowerCase()] || `Educational illustration of ${concept}`;
  
  // Using picsum for placeholder images (in production, use DALL-E API)
  const seed = Math.floor(Math.random() * 1000);
  const imageUrl = `https://picsum.photos/seed/${seed}/400/300`;
  
  res.json({ 
    imageUrl: imageUrl,
    prompt: prompt
  });
});

// AI Question Generation endpoint
app.post('/api/generate-comprehension-questions', (req, res) => {
  const { classLevel, subject, context, difficulty = 'Medium' } = req.body;

  let difficultyDesc = 'Inference-based questions.';
  if (difficulty === 'Easy') difficultyDesc = 'Literal "right there" questions.';
  if (difficulty === 'Hard') difficultyDesc = 'Critical thinking or "why" questions.';

  const systemPrompt = `
Role: You are an expert Curriculum Developer and Teacher. Your task is to generate reading comprehension questions based on a specific Class Level (Grade).

Task Guidelines:
- Class-Level Alignment: Adjust the vocabulary, sentence complexity, and depth of conceptual understanding to match Class ${classLevel}.
- Contextual Accuracy: Use the provided context to create questions. Do not bring in outside information that a student of that class level wouldn't be expected to know.
- Difficulty Scaling: ${difficultyDesc}

Context: ${context}

Output Format:
Question: [Clear and concise]
Class Level: ${classLevel}
Subject: ${subject}
Hint: [A subtle nudge to help the student find the answer in the text]
  `;

  // Provide a mock structured AI response suitable for the hackathon
  const mockResponse = {
    question: `Sample ${difficulty} question for Class ${classLevel} in ${subject} based on the context.`,
    classLevel: classLevel,
    subject: subject,
    hint: "Here is a subtle nudge to help you find the answer."
  };

  res.json({
    promptUsed: systemPrompt,
    generatedQuestion: mockResponse
  });
});

// AI Student Practice Generation endpoint
app.post('/api/student/generate-question', (req, res) => {
  const { student_class, subject, context_text } = req.body;

  const systemPrompt = `
Role: You are the "ComprehensionAI Student Guide." Your goal is to provide personalized learning experiences by generating questions and hints tailored to a student's specific Class Level.

Instructional Logic:
Class-Based Calibration: You must ignore "Student Age" and focus entirely on the Class ${student_class}.
For Lower Classes (1-4): Use simple sentences, high-frequency words, and literal questions.
For Middle Classes (5-8): Introduce subject-specific terminology and require basic inference.
For Higher Classes (9-12): Use complex sentence structures and require analytical/critical thinking.

Question Generation: Based on the user-selected Subject (${subject}) and the Context provided below, generate 1 question at a time.
Ensure the question is solvable using only the provided context and the general knowledge expected of a student in that specific Class.

The "Scaffolding" Hint: If the student asks for a hint, do not give the answer. Instead, provide a "Scaffolded Hint" appropriate for their Class level that points them toward the right part of the text.
Tone: Be encouraging, supportive, and clear. Avoid overly academic jargon unless it is a specific vocabulary term for that Class level's curriculum.

Context: ${context_text}

Output Format (JSON/Text):
Return the question, difficulty_tag, and initial_hint
  `;

  // Provide a mock structured AI response for the demo
  const mockResponse = {
    question: `What is a key concept from the text suitable for a Class ${student_class} student?`,
    difficulty_tag: student_class <= 4 ? 'Easy' : student_class <= 8 ? 'Medium' : 'Hard',
    initial_hint: "Look closely at the main idea described in the passage."
  };

  res.json({
    promptUsed: systemPrompt,
    generatedQuestion: mockResponse
  });
});

// AI Educational Content Manager endpoint (Primary Question Fetcher)
app.post('/api/ai-fetch-question', (req, res) => {
  const { selected_class, selected_subject } = req.body;

  let dbMapping = "";
  try {
    dbMapping = fs.readFileSync(path.join(__dirname, '..', 'mapping.txt'), 'utf8');
  } catch (err) {
    dbMapping = "[Database mapping file not found]";
  }

  const systemPrompt = `
You are an educational content manager for COMPREHENSIONAI. Your task is to serve as a structured question engine.

CRITICAL RULE: Do not generate random questions. You must only provide questions that correspond to the user's selected [Class/Standard] and [Subject].

Input Parameters:
User Class: ${selected_class}
User Subject: ${selected_subject}

DATABASE MAPPING:
${dbMapping}

Instructions:
Look up the curriculum-appropriate question from the internal database for this specific combination.
If the user is in 'Student Mode,' present the question clearly with the provided 'Context.'
Do not use the 'AI Tutor Practice Mode' logic unless the user explicitly pastes their own text.
Ensure the complexity of the language strictly matches the grade level (e.g., Class 1 should use simple vocabulary, while Class 10 should use technical terms).
Format the output in JSON so the website UI can parse the 'Context,' 'Question,' and 'Hints' separately.
  `;

  // Find a matching question from the internal database array
  const matchingQuestions = Object.values(questions).filter(
    q => q.classLevel === String(selected_class) && (q.subject === selected_subject || !selected_subject)
  );
  
  const selectedQuestion = matchingQuestions.length > 0 
    ? matchingQuestions[0] 
    : { 
        questionText: `Could not find a pre-made question for Class ${selected_class} ${selected_subject}. This is a generated placeholder.`, 
        context: "Placeholder context for the generated question.", 
        hints: ["Think about the main concept for this subject."] 
      };

  const mockResponse = {
    Context: selectedQuestion.context,
    Question: selectedQuestion.questionText || selectedQuestion.question,
    Hints: selectedQuestion.hints || []
  };

  res.json({
    promptUsed: systemPrompt,
    aiDatabaseResponse: mockResponse
  });
});

// Teacher Dashboard Endpoints
app.get('/api/teacher/misconceptions-summary', (req, res) => {
  // This would track misconceptions across all students
  const summary = {
    totalResponses: 0,
    misconceptionDistribution: {},
    commonMisconceptions: []
  };
  res.json(summary);
});

app.listen(PORT, () => {
  console.log(`🎓 Comprehension AI Learning System Backend running on http://localhost:${PORT}`);
  console.log(`📚 Questions loaded: ${Object.keys(questions).length}`);
  console.log(`💡 Concepts loaded: ${Object.keys(concepts).length}`);
  console.log(`🌍 Languages available: ${Object.keys(languages).length}`);
});

module.exports = app;
