/**
 * ============================================================
 * SALA - Smart Adaptive Learning Assistant
 * Main JavaScript Controller
 * ============================================================
 * 
 * This file handles:
 * - User authentication & session management
 * - Navigation between pages
 * - Quiz state & adaptive difficulty logic
 * - AI recommendation engine (mock)
 * - Local storage for offline PWA support
 * - Form validation & error handling
 * - Real-time updates & notifications
 * 
 * Usage: Include this in each HTML file:
 * <script src="sala-app.js"></script>
 */

// ============================================================
// 1. GLOBAL STATE & CONFIGURATION
// ============================================================

function toggleSidebar() {
    document.querySelector('.sidebar').classList.toggle('open');
    document.querySelector('.sidebar-overlay').classList.toggle('active');
}
const SALA = {
  version: '1.0.0',
  currentUser: null,
  config: {
    apiEndpoint: 'https://sala-7d328-default-rtdb.firebaseio.com',  // Replace with your Firebase endpoint
    quizTimeDefault: 30,
    adaptiveThreshold: 0.7,  // 70% triggers difficulty increase
    weakThreshold: 0.6,      // Below 60% = weak area
  },
  
  // Local storage keys
  KEYS: {
    USER: 'sala_user',
    SESSION: 'sala_session',
    QUIZ_STATE: 'sala_quiz_state',
    PERFORMANCE: 'sala_performance',
    PREFERENCES: 'sala_preferences',
  }
};

// ============================================================
// 2. AUTHENTICATION & SESSION MANAGEMENT
// ============================================================

class AuthManager {
  constructor() {
    this.loadSession();
  }

  // Login user
  async login(email, password, role = 'student') {
    try {
      // In production, replace with Firebase Auth API call:
      // const response = await firebase.auth().signInWithEmailAndPassword(email, password);
      
      // Demo mode - auto-login
      const isAdmin = email.toLowerCase().includes('admin') || role === 'admin';
      const isLecturer = email.toLowerCase().includes('lecturer') || role === 'lecturer';
      
      const user = {
        uid: this.generateUID(),
        email: email,
        name: this.extractNameFromEmail(email),
        role: isAdmin ? 'admin' : isLecturer ? 'lecturer' : 'student',
        initials: this.getInitials(email),
        year: 'Year 3',
        programme: 'Software Engineering',
        enrolledSubjects: ['ds', 'algo', 'db', 'oop', 'net'],
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      };

      this.saveSession(user);
      this.currentUser = user;
      
      // Track login event
      this.trackEvent('user_login', { role: user.role });
      
      return { success: true, user };
      
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: error.message };
    }
  }

  // Register new user
  async register(userData) {
    try {
      // In production, replace with Firebase Auth:
      // const response = await firebase.auth().createUserWithEmailAndPassword(email, password);
      // await firebase.firestore().collection('users').doc(response.user.uid).set(userData);
      
      const user = {
        uid: this.generateUID(),
        ...userData,
        role: userData.role || 'student',
        initials: this.getInitials(userData.firstName + ' ' + userData.lastName),
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      };

      this.saveSession(user);
      this.currentUser = user;
      
      // Initialize user data
      await this.initializeUserData(user.uid);
      
      this.trackEvent('user_register', { role: user.role });
      
      return { success: true, user };
      
    } catch (error) {
      console.error('Registration error:', error);
      return { success: false, error: error.message };
    }
  }

  // Load session from localStorage
  loadSession() {
    try {
      const userData = localStorage.getItem(SALA.KEYS.USER);
      if (userData) {
        this.currentUser = JSON.parse(userData);
        return this.currentUser;
      }
    } catch (error) {
      console.error('Session load error:', error);
    }
    return null;
  }

  // Save session to localStorage
  saveSession(user) {
    try {
      localStorage.setItem(SALA.KEYS.USER, JSON.stringify(user));
      localStorage.setItem(SALA.KEYS.SESSION, JSON.stringify({
        uid: user.uid,
        loginTime: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
      }));
    } catch (error) {
      console.error('Session save error:', error);
    }
  }

  // Logout user
  logout() {
    this.trackEvent('user_logout');
    localStorage.removeItem(SALA.KEYS.USER);
    localStorage.removeItem(SALA.KEYS.SESSION);
    this.currentUser = null;
    window.location.href = 'login.html';
  }

  // Check if user is authenticated
  isAuthenticated() {
    if (!this.currentUser) return false;
    
    try {
      const session = JSON.parse(localStorage.getItem(SALA.KEYS.SESSION));
      if (session && new Date(session.expiresAt) > new Date()) {
        return true;
      }
    } catch (error) {
      console.error('Auth check error:', error);
    }
    
    return false;
  }

  // Require authentication (use on protected pages)
  requireAuth() {
    if (!this.isAuthenticated()) {
      window.location.href = 'login.html';
      return false;
    }
    return true;
  }

  // Initialize user performance data
  async initializeUserData(uid) {
    const initialData = {
      performance: {},
      quizHistory: [],
      weakAreas: [],
      recommendations: [],
      streak: 0,
      totalQuizzes: 0,
      averageScore: 0,
    };
    
    localStorage.setItem(`${SALA.KEYS.PERFORMANCE}_${uid}`, JSON.stringify(initialData));
  }

  // Helper functions
  generateUID() {
    return 'usr_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  getInitials(name) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  extractNameFromEmail(email) {
    const name = email.split('@')[0].replace(/[._-]/g, ' ');
    return name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  trackEvent(eventName, data = {}) {
    // In production, send to analytics
    console.log(`[Analytics] ${eventName}:`, data);
  }
}

// ============================================================
// 3. QUIZ ENGINE
// ============================================================

class QuizEngine {
  constructor() {
    this.state = null;
    this.loadState();
  }

  // Start a new quiz
  startQuiz(config) {
    const { subject, difficulty, questionCount, timePerQuestion } = config;
    
    this.state = {
      subject,
      difficulty,
      questionCount,
      timePerQuestion,
      questions: this.generateQuestions(subject, difficulty, questionCount),
      currentIndex: 0,
      answers: [],
      correctCount: 0,
      wrongCount: 0,
      startTime: Date.now(),
      status: 'active',
    };
    
    this.saveState();
    return this.state;
  }

  // Generate questions (mock - replace with API call)
  generateQuestions(subject, difficulty, count) {
    // In production: fetch from Firebase/API
    // const response = await fetch(`/api/questions?subject=${subject}&difficulty=${difficulty}&count=${count}`);
    
    const questionBank = this.getQuestionBank(subject);
    return this.shuffleArray(questionBank).slice(0, count);
  }

  // Get current question
  getCurrentQuestion() {
    if (!this.state || this.state.currentIndex >= this.state.questions.length) {
      return null;
    }
    return this.state.questions[this.state.currentIndex];
  }

  // Submit answer
  submitAnswer(answerIndex) {
    if (!this.state || this.state.status !== 'active') return null;
    
    const question = this.getCurrentQuestion();
    const isCorrect = answerIndex === question.correctAnswer;
    const timeTaken = Date.now() - this.state.questionStartTime;
    
    const answerRecord = {
      questionId: question.id,
      questionText: question.text,
      selectedAnswer: answerIndex,
      correctAnswer: question.correctAnswer,
      isCorrect,
      timeTaken,
      timestamp: new Date().toISOString(),
    };
    
    this.state.answers.push(answerRecord);
    
    if (isCorrect) {
      this.state.correctCount++;
    } else {
      this.state.wrongCount++;
    }
    
    // Adaptive difficulty adjustment
    if (this.state.difficulty === 'adaptive') {
      this.adjustDifficulty();
    }
    
    this.saveState();
    return answerRecord;
  }

  // Move to next question
  nextQuestion() {
    if (!this.state) return false;
    
    this.state.currentIndex++;
    this.state.questionStartTime = Date.now();
    
    if (this.state.currentIndex >= this.state.questions.length) {
      return this.completeQuiz();
    }
    
    this.saveState();
    return true;
  }

  // Adaptive difficulty adjustment
  adjustDifficulty() {
    const recentAnswers = this.state.answers.slice(-3);
    if (recentAnswers.length < 3) return;
    
    const recentAccuracy = recentAnswers.filter(a => a.isCorrect).length / recentAnswers.length;
    
    if (recentAccuracy >= 0.8) {
      // Increase difficulty
      console.log('[AI] Performance high - increasing difficulty');
    } else if (recentAccuracy <= 0.4) {
      // Decrease difficulty
      console.log('[AI] Performance low - decreasing difficulty');
    }
  }

  // Complete quiz and calculate results
  completeQuiz() {
    if (!this.state) return null;
    
    this.state.status = 'completed';
    this.state.endTime = Date.now();
    this.state.totalTime = this.state.endTime - this.state.startTime;
    this.state.accuracy = this.state.correctCount / this.state.questions.length;
    this.state.score = Math.round(this.state.accuracy * 100);
    
    // Save to performance history
    this.saveToHistory();
    
    // Trigger AI recommendations update
    this.updateRecommendations();
    
    this.saveState();
    return this.state;
  }

  // Save quiz to history
  saveToHistory() {
    const auth = new AuthManager();
    if (!auth.currentUser) return;
    
    const performanceKey = `${SALA.KEYS.PERFORMANCE}_${auth.currentUser.uid}`;
    const data = JSON.parse(localStorage.getItem(performanceKey) || '{}');
    
    data.quizHistory = data.quizHistory || [];
    data.quizHistory.push({
      subject: this.state.subject,
      score: this.state.score,
      accuracy: this.state.accuracy,
      totalQuestions: this.state.questions.length,
      correctCount: this.state.correctCount,
      wrongCount: this.state.wrongCount,
      totalTime: this.state.totalTime,
      difficulty: this.state.difficulty,
      completedAt: new Date().toISOString(),
    });
    
    // Update aggregate stats
    data.totalQuizzes = (data.totalQuizzes || 0) + 1;
    const allScores = data.quizHistory.map(q => q.score);
    data.averageScore = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);
    
    // Update subject mastery
    data.performance = data.performance || {};
    data.performance[this.state.subject] = data.performance[this.state.subject] || { scores: [], avgScore: 0 };
    data.performance[this.state.subject].scores.push(this.state.score);
    data.performance[this.state.subject].avgScore = Math.round(
      data.performance[this.state.subject].scores.reduce((a, b) => a + b, 0) / 
      data.performance[this.state.subject].scores.length
    );
    
    localStorage.setItem(performanceKey, JSON.stringify(data));
  }

  // Update AI recommendations
  updateRecommendations() {
    const auth = new AuthManager();
    if (!auth.currentUser) return;
    
    const performanceKey = `${SALA.KEYS.PERFORMANCE}_${auth.currentUser.uid}`;
    const data = JSON.parse(localStorage.getItem(performanceKey) || '{}');
    
    // Identify weak areas (< 60%)
    const weakAreas = [];
    for (const [subject, perf] of Object.entries(data.performance || {})) {
      if (perf.avgScore < 60) {
        weakAreas.push({ subject, score: perf.avgScore, priority: 'high' });
      } else if (perf.avgScore < 70) {
        weakAreas.push({ subject, score: perf.avgScore, priority: 'medium' });
      }
    }
    
    data.weakAreas = weakAreas.sort((a, b) => a.score - b.score);
    
    // Generate recommendations
    data.recommendations = weakAreas.map(area => ({
      type: 'remedial_quiz',
      subject: area.subject,
      priority: area.priority,
      reason: `Your score of ${area.score}% indicates gaps in this topic`,
      action: 'Take a focused quiz to improve',
      generatedAt: new Date().toISOString(),
    }));
    
    localStorage.setItem(performanceKey, JSON.stringify(data));
    
    console.log('[AI] Recommendations updated:', data.recommendations);
  }

  // Load quiz state from localStorage
  loadState() {
    try {
      const saved = localStorage.getItem(SALA.KEYS.QUIZ_STATE);
      if (saved) {
        this.state = JSON.parse(saved);
      }
    } catch (error) {
      console.error('Quiz state load error:', error);
    }
  }

  // Save quiz state to localStorage
  saveState() {
    try {
      localStorage.setItem(SALA.KEYS.QUIZ_STATE, JSON.stringify(this.state));
    } catch (error) {
      console.error('Quiz state save error:', error);
    }
  }

  // Clear quiz state
  clearState() {
    this.state = null;
    localStorage.removeItem(SALA.KEYS.QUIZ_STATE);
  }

  // Helper: shuffle array
  shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Mock question bank (replace with API)
  getQuestionBank(subject) {
    const banks = {
      ds: [
        { id: 'ds1', text: 'What is the time complexity of searching in a balanced BST?', options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], correctAnswer: 1 },
        { id: 'ds2', text: 'Which data structure uses LIFO?', options: ['Queue', 'Stack', 'Heap', 'Tree'], correctAnswer: 1 },
        { id: 'ds3', text: 'In a max-heap, the root is:', options: ['Smallest', 'Largest', 'Random', 'Median'], correctAnswer: 1 },
      ],
      algo: [
        { id: 'a1', text: 'What is the time complexity of Merge Sort?', options: ['O(n²)', 'O(n log n)', 'O(n)', 'O(log n)'], correctAnswer: 1 },
        { id: 'a2', text: 'Binary Search requires:', options: ['Sorted array', 'Unsorted array', 'Even length', 'Unique values'], correctAnswer: 0 },
      ],
      db: [
        { id: 'db1', text: 'ACID stands for:', options: ['Access Control Index Data', 'Atomicity Consistency Isolation Durability', 'Atomic Complete Isolated Distributed', 'None'], correctAnswer: 1 },
      ],
      oop: [
        { id: 'oop1', text: 'Method overriding occurs when:', options: ['Same class', 'Subclass redefines parent', 'Two same names', 'Different return'], correctAnswer: 1 },
      ],
      net: [
        { id: 'net1', text: 'Which layer handles routing?', options: ['Data Link', 'Transport', 'Network', 'Application'], correctAnswer: 2 },
      ],
    };
    return banks[subject] || banks.ds;
  }
}

// ============================================================
// 4. PERFORMANCE & ANALYTICS
// ============================================================

class PerformanceTracker {
  constructor(userId) {
    this.userId = userId;
    this.storageKey = `${SALA.KEYS.PERFORMANCE}_${userId}`;
    this.data = this.load();
  }

  load() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      return saved ? JSON.parse(saved) : this.getDefaultData();
    } catch (error) {
      console.error('Performance load error:', error);
      return this.getDefaultData();
    }
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch (error) {
      console.error('Performance save error:', error);
    }
  }

  getDefaultData() {
    return {
      performance: {},
      quizHistory: [],
      weakAreas: [],
      recommendations: [],
      streak: 0,
      totalQuizzes: 0,
      averageScore: 0,
      studyHours: 0,
      lastActive: new Date().toISOString(),
    };
  }

  // Get dashboard stats
  getDashboardStats() {
    return {
      totalQuizzes: this.data.totalQuizzes || 0,
      averageScore: this.data.averageScore || 0,
      studyHours: this.data.studyHours || 0,
      streak: this.calculateStreak(),
      weeklyProgress: this.getWeeklyProgress(),
      subjectMastery: this.getSubjectMastery(),
      weakAreas: this.data.weakAreas || [],
    };
  }

  // Calculate streak
  calculateStreak() {
    const history = this.data.quizHistory || [];
    if (history.length === 0) return 0;
    
    let streak = 0;
    const today = new Date().setHours(0, 0, 0, 0);
    
    for (let i = history.length - 1; i >= 0; i--) {
      const quizDate = new Date(history[i].completedAt).setHours(0, 0, 0, 0);
      const daysDiff = Math.floor((today - quizDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === streak) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  }

  // Get weekly progress
  getWeeklyProgress() {
    const history = this.data.quizHistory || [];
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    
    const thisWeek = history.filter(q => new Date(q.completedAt).getTime() > weekAgo);
    
    const dailyScores = {};
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    thisWeek.forEach(quiz => {
      const day = days[new Date(quiz.completedAt).getDay()];
      dailyScores[day] = dailyScores[day] || [];
      dailyScores[day].push(quiz.score);
    });
    
    const result = [];
    days.forEach(day => {
      if (dailyScores[day]) {
        const avg = Math.round(dailyScores[day].reduce((a, b) => a + b, 0) / dailyScores[day].length);
        result.push({ day, score: avg });
      } else {
        result.push({ day, score: 0 });
      }
    });
    
    return result;
  }

  // Get subject mastery
  getSubjectMastery() {
    const perf = this.data.performance || {};
    return Object.entries(perf).map(([subject, data]) => ({
      subject,
      mastery: data.avgScore || 0,
      quizzesTaken: data.scores?.length || 0,
    }));
  }
}

// ============================================================
// 5. UI HELPERS & UTILITIES
// ============================================================

class UIHelper {
  // Show toast notification
  static showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer') || document.body;
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    
    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: '💬',
    };
    
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add('show'));
    });
    
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  // Format time (seconds to mm:ss)
  static formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  // Format date
  static formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    return date.toLocaleDateString();
  }

  // Validate email
  static validateEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }

  // Validate password strength
  static checkPasswordStrength(password) {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    
    const levels = ['weak', 'fair', 'good', 'strong'];
    return { score, level: levels[Math.max(0, score - 1)] };
  }

  // Debounce function
  static debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}

// ============================================================
// 6. INITIALIZE & EXPORT
// ============================================================

// Auto-initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  console.log(`[SALA] v${SALA.version} initialized`);
  
  // Create global instances
  window.salaAuth = new AuthManager();
  window.salaQuiz = new QuizEngine();
  window.salaUI = UIHelper;
  
  // Update UI if user is logged in
  if (window.salaAuth.currentUser) {
    updateUIForUser(window.salaAuth.currentUser);
  }
});

function nav(url){window.location.href=url}

// Update UI elements with user data
function updateUIForUser(user) {
  // Update sidebar
  const nameEl = document.getElementById('userName') || document.getElementById('sidebar-name');
  const roleEl = document.getElementById('userRole') || document.getElementById('sidebar-role');
  const avaEl = document.getElementById('userAva') || document.getElementById('sidebar-avatar');
  
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = `${user.role.charAt(0).toUpperCase() + user.role.slice(1)} • ${user.year || ''}`;
  if (avaEl) avaEl.textContent = user.initials;
  
  // Show/hide admin nav
  if (user.role === 'admin' || user.role === 'lecturer') {
    const adminNav = document.getElementById('admin-nav');
    const adminSection = document.getElementById('admin-section');
    if (adminNav) adminNav.style.display = 'flex';
    if (adminSection) adminSection.style.display = 'block';
  }
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SALA, AuthManager, QuizEngine, PerformanceTracker, UIHelper };
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('SW registered:', reg))
      .catch(err => console.error('SW registration failed:', err));
  });
}