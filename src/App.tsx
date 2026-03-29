import React, { useState, useEffect } from 'react';
import { User, WorkoutPlan } from './types';
import { Toaster, toast } from 'sonner';
import { 
  Dumbbell, 
  LayoutDashboard, 
  Calendar, 
  BarChart2, 
  Utensils, 
  User as UserIcon,
  LogOut,
  MessageSquare,
  ChevronRight,
  CheckCircle2,
  Circle,
  Plus,
  ArrowRight,
  Calculator,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { calculateBMI, getBMICategory, cn } from './lib/utils';
import { generateWorkoutPlan, getNutritionAdvice, chatWithTrainer, generateWeeklyNutritionPlan } from './services/geminiService';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import ReactMarkdown from 'react-markdown';

// Simulated Database (LocalStorage)
const DB_KEY = 'person_ai_trainer_db';

const getDB = (): User[] => {
  const data = localStorage.getItem(DB_KEY);
  return data ? JSON.parse(data) : [];
};

const saveToDB = (users: User[]) => {
  localStorage.setItem(DB_KEY, JSON.stringify(users));
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'login' | 'onboarding' | 'dashboard' | 'planning' | 'analysis' | 'nutrition' | 'chat'>('login');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('current_user');
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      if (!parsedUser.onboarded) {
        setView('onboarding');
      } else {
        setView('dashboard');
      }
    }
  }, []);

  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    const db = getDB();
    const existingUser = db.find(u => u.email === email && u.password === password);

    if (existingUser) {
      setUser(existingUser);
      localStorage.setItem('current_user', JSON.stringify(existingUser));
      if (!existingUser.onboarded) {
        setView('onboarding');
      } else {
        setView('dashboard');
      }
      toast.success(`Bentornato, ${existingUser.name}!`);
    } else {
      toast.error("Credenziali non valide");
    }
  };

  const handleSignup = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    const db = getDB();
    if (db.find(u => u.email === email)) {
      toast.error("Email già registrata");
      return;
    }

    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      password,
      onboarded: false,
      completedExercises: [],
      chatHistory: []
    };

    db.push(newUser);
    saveToDB(db);
    setUser(newUser);
    localStorage.setItem('current_user', JSON.stringify(newUser));
    setView('onboarding');
    toast.success("Account creato con successo!");
  };

  const handleGoogleLogin = () => {
    toast.info("Accesso con Google in fase di sviluppo");
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('current_user');
    setView('login');
    toast.info("Logout effettuato");
  };

  const updateUserData = (updates: Partial<User>) => {
    if (!user) return;
    console.log("Updating user data:", updates);
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem('current_user', JSON.stringify(updatedUser));
    
    const db = getDB();
    const index = db.findIndex(u => u.id === user.id);
    if (index !== -1) {
      db[index] = updatedUser;
      saveToDB(db);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans">
      <Toaster position="top-center" />
      
      <AnimatePresence mode="wait">
        {view === 'login' && (
          <LoginView onLogin={handleLogin} onSignup={handleSignup} onGoogleLogin={handleGoogleLogin} />
        )}

        {user && (
          <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            {view !== 'onboarding' && (
              <Sidebar currentView={view} setView={setView} onLogout={handleLogout} />
            )}

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-4 md:p-8">
              {view === 'onboarding' && (
                <OnboardingView user={user} onComplete={(data) => {
                  updateUserData({ ...data, onboarded: true });
                  setView('dashboard');
                }} />
              )}
              {view === 'dashboard' && <DashboardView user={user} setView={setView} updateUserData={updateUserData} />}
              {view === 'planning' && <PlanningView user={user} updateUserData={updateUserData} />}
              {view === 'analysis' && <AnalysisView user={user} />}
              {view === 'nutrition' && <NutritionView user={user} updateUserData={updateUserData} />}
              {view === 'chat' && <ChatView user={user} updateUserData={updateUserData} setView={setView} />}
            </main>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LoginView({ onLogin, onSignup, onGoogleLogin }: any) {
  const [isSignup, setIsSignup] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      exit={{ opacity: 0 }}
      className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-600 to-indigo-700"
    >
      <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 mb-4 bg-blue-100 rounded-full">
            <Dumbbell className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-3xl font-bold text-neutral-900">PersonAITrainer</h1>
          <p className="text-neutral-500">Il tuo coach AI sempre con te</p>
        </div>

        <form onSubmit={isSignup ? onSignup : onLogin} className="space-y-4">
          {isSignup && (
            <div>
              <label className="block text-sm font-medium text-neutral-700">Nome</label>
              <input 
                name="name" 
                type="text" 
                required 
                className="w-full px-4 py-2 mt-1 border border-neutral-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="Il tuo nome"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-neutral-700">Email</label>
            <input 
              name="email" 
              type="email" 
              required 
              className="w-full px-4 py-2 mt-1 border border-neutral-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="esempio@email.it"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700">Password</label>
            <input 
              name="password" 
              type="password" 
              required 
              className="w-full px-4 py-2 mt-1 border border-neutral-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="••••••••"
            />
          </div>
          <button 
            type="submit" 
            className="w-full py-3 font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            {isSignup ? "Registrati" : "Accedi"}
          </button>
        </form>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-neutral-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 text-neutral-500 bg-white">Oppure continua con</span>
          </div>
        </div>

        <button 
          onClick={onGoogleLogin}
          className="flex items-center justify-center w-full py-3 space-x-2 font-medium border border-neutral-200 rounded-lg hover:bg-neutral-50 transition-colors"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          <span>Google</span>
        </button>

        <p className="mt-8 text-center text-neutral-600">
          {isSignup ? "Hai già un account?" : "Non hai un account?"}{" "}
          <button 
            onClick={() => setIsSignup(!isSignup)} 
            className="font-semibold text-blue-600 hover:underline"
          >
            {isSignup ? "Accedi" : "Registrati"}
          </button>
        </p>
      </div>
    </motion.div>
  );
}

function Sidebar({ currentView, setView, onLogout }: any) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'planning', label: 'Pianificazione', icon: Calendar },
    { id: 'analysis', label: 'Analisi', icon: BarChart2 },
    { id: 'nutrition', label: 'Alimentazione', icon: Utensils },
    { id: 'chat', label: 'AI Trainer', icon: MessageSquare },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-neutral-200 h-full">
      <div className="p-6 flex items-center space-x-3">
        <div className="p-2 bg-blue-600 rounded-lg">
          <Dumbbell className="w-6 h-6 text-white" />
        </div>
        <span className="text-xl font-bold tracking-tight">PersonAI</span>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-4">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id as any)}
            className={cn(
              "flex items-center w-full px-4 py-3 space-x-3 rounded-xl transition-all duration-200",
              currentView === item.id 
                ? "bg-blue-50 text-blue-600 shadow-sm" 
                : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
            )}
          >
            <item.icon className="w-5 h-5" />
            <span className="font-medium">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-neutral-100">
        <button 
          onClick={onLogout}
          className="flex items-center w-full px-4 py-3 space-x-3 text-red-500 rounded-xl hover:bg-red-50 transition-all"
        >
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Logout</span>
        </button>
      </div>
    </aside>
  );
}

function OnboardingView({ user, onComplete }: { user: User, onComplete: (data: any) => void }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    weight: 70,
    height: 175,
    goals: '',
    problems: '',
    equipment: ''
  });

  const bmi = calculateBMI(formData.weight, formData.height);
  const bmiCategory = getBMICategory(bmi);

  const nextStep = () => setStep(step + 1);
  const prevStep = () => setStep(step - 1);

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold">Benvenuto, {user.name}!</h2>
          <span className="text-neutral-500 text-sm">Passaggio {step} di 3</span>
        </div>
        <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-blue-600" 
            initial={{ width: 0 }}
            animate={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div 
            key="step1"
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            className="space-y-6"
          >
            <h3 className="text-xl font-semibold">Parlaci della tua fisicità</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Peso (kg)</label>
                <input 
                  type="number" 
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
                  className="w-full p-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Altezza (cm)</label>
                <input 
                  type="number" 
                  value={formData.height}
                  onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
                  className="w-full p-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="p-6 bg-blue-50 rounded-2xl border border-blue-100 flex items-center space-x-6">
              <div className="p-4 bg-white rounded-xl shadow-sm">
                <Calculator className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-blue-600 font-semibold uppercase tracking-wider">Il tuo BMI Calcolato</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-4xl font-bold text-neutral-900">{bmi}</span>
                  <span className="text-lg font-medium text-neutral-600">{bmiCategory}</span>
                </div>
              </div>
            </div>

            <button onClick={nextStep} className="w-full py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center space-x-2">
              <span>Continua</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div 
            key="step2"
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            className="space-y-6"
          >
            <h3 className="text-xl font-semibold">Quali sono i tuoi obiettivi?</h3>
            <div className="space-y-4">
              <textarea 
                placeholder="Esempio: Voglio perdere 5kg, aumentare la massa muscolare, migliorare la resistenza..."
                value={formData.goals}
                onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                className="w-full h-32 p-4 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              />
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Hai problematiche fisiche o infortuni?</label>
                <textarea 
                  placeholder="Esempio: Dolore cronico alla schiena, infortunio al ginocchio sinistro..."
                  value={formData.problems}
                  onChange={(e) => setFormData({ ...formData, problems: e.target.value })}
                  className="w-full h-24 p-4 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>
            </div>
            <div className="flex space-x-4">
              <button onClick={prevStep} className="flex-1 py-4 bg-neutral-100 text-neutral-600 font-bold rounded-xl hover:bg-neutral-200 transition-all">Indietro</button>
              <button onClick={nextStep} className="flex-1 py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all">Continua</button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div 
            key="step3"
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            className="space-y-6"
          >
            <h3 className="text-xl font-semibold">Che attrezzatura hai a disposizione?</h3>
            <textarea 
              placeholder="Esempio: Manubri, elastici, tappetino, panca, o solo corpo libero..."
              value={formData.equipment}
              onChange={(e) => setFormData({ ...formData, equipment: e.target.value })}
              className="w-full h-32 p-4 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none resize-none"
            />
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 flex items-start space-x-3">
              <Info className="w-5 h-5 text-amber-600 mt-0.5" />
              <p className="text-sm text-amber-800">Queste informazioni verranno utilizzate dalla nostra AI per creare il tuo piano perfetto.</p>
            </div>
            <div className="flex space-x-4">
              <button onClick={prevStep} className="flex-1 py-4 bg-neutral-100 text-neutral-600 font-bold rounded-xl hover:bg-neutral-200 transition-all">Indietro</button>
              <button 
                onClick={() => onComplete({ 
                  ...formData, 
                  bmi,
                  weightHistory: [{ date: new Date().toLocaleDateString('it-IT'), weight: formData.weight }],
                  activityHistory: []
                })} 
                className="flex-1 py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
              >
                Completa Profilo
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DashboardView({ user, setView, updateUserData }: { user: User, setView: any, updateUserData: any }) {
  const today = new Date().toLocaleDateString('it-IT', { weekday: 'long' });
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [newWeight, setNewWeight] = useState(user.weight || 70);

  const handleUpdateWeight = () => {
    const todayStr = new Date().toLocaleDateString('it-IT');
    const history = [...(user.weightHistory || [])];
    const existingIndex = history.findIndex(h => h.date === todayStr);
    
    if (existingIndex !== -1) {
      history[existingIndex].weight = newWeight;
    } else {
      history.push({ date: todayStr, weight: newWeight });
    }

    const bmi = calculateBMI(newWeight, user.height || 175);
    updateUserData({ weight: newWeight, weightHistory: history, bmi });
    setShowWeightModal(false);
    toast.success("Peso aggiornato!");
  };
  
  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900">Ciao, {user.name} 👋</h1>
          <p className="text-neutral-500">Oggi è {today}. Pronto per allenarti?</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-neutral-900">BMI: {user.bmi}</p>
            <p className="text-xs text-neutral-500">{getBMICategory(user.bmi || 0)}</p>
          </div>
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
            <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              <span>Prossimo Allenamento</span>
            </h3>
            {user.workoutPlan ? (
              <div className="flex items-center justify-between p-4 bg-neutral-50 rounded-xl">
                <div>
                  <p className="font-bold text-neutral-900">{user.workoutPlan.planName}</p>
                  <p className="text-sm text-neutral-500">Focus: {user.workoutPlan.workouts[0].focus}</p>
                </div>
                <button 
                  onClick={() => setView('planning')}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition-all"
                >
                  Inizia ora
                </button>
              </div>
            ) : (
              <div className="text-center py-8 space-y-4">
                <p className="text-neutral-500">Non hai ancora un piano di allenamento.</p>
                <button 
                  onClick={() => setView('chat')}
                  className="px-6 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-md"
                >
                  Crea il tuo piano con l'AI
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm relative group">
              <p className="text-sm text-neutral-500 font-medium">Peso Attuale</p>
              <p className="text-2xl font-bold text-neutral-900 mt-1">{user.weight} kg</p>
              <button 
                onClick={() => setShowWeightModal(true)}
                className="absolute top-4 right-4 p-1 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
              <p className="text-sm text-neutral-500 font-medium">Altezza</p>
              <p className="text-2xl font-bold text-neutral-900 mt-1">{user.height} cm</p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-indigo-600 p-6 rounded-2xl text-white shadow-lg shadow-indigo-100 relative overflow-hidden">
            <div className="relative z-10">
              <h3 className="text-lg font-bold mb-2">Nutrizione</h3>
              <p className="text-indigo-100 text-sm mb-4">Ottieni consigli alimentari personalizzati basati sui tuoi obiettivi.</p>
              <button 
                onClick={() => setView('nutrition')}
                className="w-full py-2 bg-white text-indigo-600 font-bold rounded-lg hover:bg-indigo-50 transition-all"
              >
                Vai alla sezione
              </button>
            </div>
            <Utensils className="absolute -right-4 -bottom-4 w-24 h-24 text-indigo-500 opacity-20" />
          </div>

          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
            <h3 className="text-lg font-bold mb-4">I tuoi progressi</h3>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={user.activityHistory?.slice(-7) || []}>
                  <Bar dataKey="completedCount" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <button 
              onClick={() => setView('analysis')}
              className="w-full mt-4 text-sm font-bold text-blue-600 hover:underline"
            >
              Vedi analisi completa
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-sm"
            >
              <h3 className="text-xl font-bold mb-4">Aggiorna Peso</h3>
              <div className="space-y-4">
                <input 
                  type="number" 
                  value={newWeight}
                  onChange={(e) => setNewWeight(Number(e.target.value))}
                  className="w-full p-4 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex space-x-3">
                  <button onClick={() => setShowWeightModal(false)} className="flex-1 py-3 bg-neutral-100 font-bold rounded-xl">Annulla</button>
                  <button onClick={handleUpdateWeight} className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl">Salva</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlanningView({ user, updateUserData }: { user: User, updateUserData: any }) {
  const [selectedDay, setSelectedDay] = useState(0);
  const [activeTab, setActiveTab] = useState<'workout' | 'nutrition'>('workout');
  const [loadingNutrition, setLoadingNutrition] = useState(false);

  const handleGenerateNutrition = async () => {
    setLoadingNutrition(true);
    try {
      const plan = await generateWeeklyNutritionPlan(user);
      updateUserData({ nutritionPlan: plan });
      toast.success("Piano alimentare generato e aggiunto!");
      setActiveTab('nutrition');
    } catch (error) {
      toast.error("Errore nella generazione del piano alimentare");
    } finally {
      setLoadingNutrition(false);
    }
  };

  if (!user.workoutPlan && !user.nutritionPlan) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-6">
        <div className="p-6 bg-blue-100 rounded-full">
          <Calendar className="w-12 h-12 text-blue-600" />
        </div>
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold mb-2">Pianifica il tuo successo</h2>
          <p className="text-neutral-500">Non hai ancora un piano. Chiedi al nostro AI Trainer di crearne uno su misura per te.</p>
        </div>
      </div>
    );
  }

  const currentWorkout = user.workoutPlan?.workouts?.[selectedDay];
  const currentNutrition = user.nutritionPlan?.days?.[selectedDay];

  const toggleExercise = (exerciseName: string) => {
    if (!currentWorkout) return;
    const todayStr = new Date().toLocaleDateString('it-IT');
    const id = `${currentWorkout.day}-${exerciseName}-${todayStr}`;
    const completed = user.completedExercises || [];
    const activity = [...(user.activityHistory || [])];
    const activityIndex = activity.findIndex(a => a.date === todayStr);

    if (completed.includes(id)) {
      const newCompleted = completed.filter(i => i !== id);
      if (activityIndex !== -1) {
        activity[activityIndex].completedCount = Math.max(0, activity[activityIndex].completedCount - 1);
      }
      updateUserData({ completedExercises: newCompleted, activityHistory: activity });
    } else {
      const newCompleted = [...completed, id];
      if (activityIndex !== -1) {
        activity[activityIndex].completedCount += 1;
      } else {
        activity.push({ date: todayStr, completedCount: 1 });
      }
      updateUserData({ completedExercises: newCompleted, activityHistory: activity });
      toast.success("Esercizio completato!");
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900">
            {activeTab === 'workout' ? (user.workoutPlan?.planName || "Allenamento") : (user.nutritionPlan?.planName || "Alimentazione")}
          </h1>
          <p className="text-neutral-500">Gestisci il tuo piano settimanale</p>
        </div>
        <div className="flex bg-neutral-100 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('workout')}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-bold transition-all",
              activeTab === 'workout' ? "bg-white text-blue-600 shadow-sm" : "text-neutral-500"
            )}
          >
            Allenamento
          </button>
          <button 
            onClick={() => setActiveTab('nutrition')}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-bold transition-all",
              activeTab === 'nutrition' ? "bg-white text-indigo-600 shadow-sm" : "text-neutral-500"
            )}
          >
            Alimentazione
          </button>
        </div>
      </header>

      <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
        {(activeTab === 'workout' ? user.workoutPlan?.workouts : user.nutritionPlan?.days)?.map((w, idx) => (
          <button
            key={idx}
            onClick={() => setSelectedDay(idx)}
            className={cn(
              "flex-shrink-0 px-6 py-3 rounded-xl font-bold transition-all",
              selectedDay === idx 
                ? (activeTab === 'workout' ? "bg-blue-600 text-white shadow-lg shadow-blue-100" : "bg-indigo-600 text-white shadow-lg shadow-indigo-100")
                : "bg-white text-neutral-500 border border-neutral-200 hover:border-blue-300"
            )}
          >
            {w.day}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {activeTab === 'workout' ? (
            currentWorkout ? (
              <>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xl font-bold">{currentWorkout.focus}</h2>
                  <span className="text-sm font-medium px-3 py-1 bg-blue-100 text-blue-600 rounded-full">
                    {currentWorkout.exercises?.length || 0} Esercizi
                  </span>
                </div>
                
                {currentWorkout.exercises?.map((ex, idx) => {
                  const isCompleted = user.completedExercises?.includes(`${currentWorkout.day}-${ex.name}-${new Date().toLocaleDateString('it-IT')}`);
                  return (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className={cn(
                        "p-5 rounded-2xl border transition-all flex items-center justify-between",
                        isCompleted ? "bg-green-50 border-green-200" : "bg-white border-neutral-200 shadow-sm"
                      )}
                    >
                      <div className="flex items-center space-x-4">
                        <button 
                          onClick={() => toggleExercise(ex.name)}
                          className={cn(
                            "p-2 rounded-full transition-all",
                            isCompleted ? "text-green-600" : "text-neutral-300 hover:text-blue-500"
                          )}
                        >
                          {isCompleted ? <CheckCircle2 className="w-8 h-8" /> : <Circle className="w-8 h-8" />}
                        </button>
                        <div>
                          <h4 className={cn("font-bold text-lg", isCompleted && "text-green-800 line-through opacity-60")}>{ex.name}</h4>
                          <p className="text-sm text-neutral-500">{ex.sets} serie x {ex.reps}</p>
                        </div>
                      </div>
                      <button className="p-2 text-neutral-400 hover:text-neutral-600">
                        <span className="sr-only">Info</span>
                        <Info className="w-5 h-5" />
                      </button>
                    </motion.div>
                  );
                })}
                {!currentWorkout.exercises?.length && (
                  <div className="p-8 text-center text-neutral-400 border border-dashed border-neutral-200 rounded-2xl">
                    Nessun esercizio previsto per questa sessione.
                  </div>
                )}
              </>
            ) : (
              <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-neutral-300">
                <p className="text-neutral-500">Nessun allenamento previsto per questo giorno.</p>
              </div>
            )
          ) : (
            currentNutrition ? (
              <div className="space-y-6">
                <h2 className="text-xl font-bold mb-4">Piano Alimentare - {currentNutrition.day}</h2>
                {currentNutrition.meals.map((meal, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="p-6 bg-white rounded-2xl border border-neutral-200 shadow-sm"
                  >
                    <div className="flex items-center space-x-3 mb-3">
                      <div className="p-2 bg-indigo-50 rounded-lg">
                        <Utensils className="w-4 h-4 text-indigo-600" />
                      </div>
                      <h4 className="font-bold text-indigo-900">{meal.type}</h4>
                    </div>
                    <p className="text-neutral-700 leading-relaxed">{meal.content}</p>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-neutral-300 flex flex-col items-center">
                <p className="text-neutral-500 mb-6">Nessun piano alimentare previsto per questo giorno.</p>
                {!user.nutritionPlan && (
                  <button 
                    onClick={handleGenerateNutrition}
                    disabled={loadingNutrition}
                    className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center space-x-2"
                  >
                    {loadingNutrition ? (
                      <span>Generazione in corso...</span>
                    ) : (
                      <>
                        <Plus className="w-5 h-5" />
                        <span>Genera Piano Alimentare</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )
          )}
        </div>

        <div className="space-y-6">
          {activeTab === 'workout' ? (
            <>
              <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
                <h3 className="font-bold mb-4">Note Allenamento</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Assicurati di riscaldarti per almeno 5-10 minuti prima di iniziare. 
                  Mantieni una corretta idratazione e ascolta il tuo corpo.
                </p>
              </div>
              {currentWorkout && (
                <div className="bg-blue-600 p-6 rounded-2xl text-white">
                  <h3 className="font-bold mb-2">Progressi Giorno</h3>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl font-bold">
                      {Math.round(((currentWorkout.exercises?.filter(ex => 
                        user.completedExercises?.includes(`${currentWorkout.day}-${ex.name}-${new Date().toLocaleDateString('it-IT')}`)
                      ).length || 0) / (currentWorkout.exercises?.length || 1)) * 100)}%
                    </span>
                    <Dumbbell className="w-8 h-8 opacity-50" />
                  </div>
                  <div className="w-full h-2 bg-blue-400 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-white" 
                      style={{ width: `${((currentWorkout.exercises?.filter(ex => 
                        user.completedExercises?.includes(`${currentWorkout.day}-${ex.name}-${new Date().toLocaleDateString('it-IT')}`)
                      ).length || 0) / (currentWorkout.exercises?.length || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
              <h3 className="font-bold mb-4">Consigli Nutrizionali</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Cerca di mangiare lentamente e di masticare bene. Bevi almeno 2 litri di acqua al giorno. 
                Evita cibi processati e zuccheri raffinati.
              </p>
              <div className="mt-6 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                <p className="text-xs text-indigo-800 font-medium">
                  Il tuo piano è calcolato per un obiettivo di: <span className="font-bold">{user.goals}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AnalysisView({ user }: { user: User }) {
  const weightData = user.weightHistory || [];
  const activityData = user.activityHistory || [];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-neutral-900">Analisi Progressi</h1>
        <p className="text-neutral-500">Visualizza i tuoi risultati nel tempo</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
          <h3 className="font-bold mb-6">Andamento Peso (kg)</h3>
          <div className="h-64">
            {weightData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} />
                  <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    labelStyle={{ fontWeight: 'bold' }}
                  />
                  <Line type="monotone" dataKey="weight" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400">Nessun dato disponibile</div>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
          <h3 className="font-bold mb-6">Esercizi Completati</h3>
          <div className="h-64">
            {activityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#999' }} />
                  <YAxis hide />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="completedCount" fill="#818cf8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400">Nessun dato disponibile</div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white p-8 rounded-2xl border border-neutral-200 shadow-sm">
        <h3 className="font-bold mb-6">Statistiche Generali</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="text-center">
            <p className="text-sm text-neutral-500 mb-1">BMI Attuale</p>
            <p className="text-3xl font-bold text-blue-600">{user.bmi}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-neutral-500 mb-1">Variazione Peso</p>
            <p className="text-3xl font-bold text-green-600">
              {weightData.length > 1 ? (weightData[weightData.length - 1].weight - weightData[0].weight).toFixed(1) : 0} kg
            </p>
          </div>
          <div className="text-center">
            <p className="text-sm text-neutral-500 mb-1">Esercizi Totali</p>
            <p className="text-3xl font-bold text-neutral-900">{user.completedExercises?.length || 0}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-neutral-500 mb-1">Giorni Attivi</p>
            <p className="text-3xl font-bold text-orange-500">{activityData.length}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function NutritionView({ user, updateUserData }: { user: User, updateUserData: any }) {
  const [query, setQuery] = useState('');
  const [advice, setAdvice] = useState('');
  const [weeklyPlan, setWeeklyPlan] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [loadingWeekly, setLoadingWeekly] = useState(false);

  const handleGetAdvice = async () => {
    if (!query) return;
    setLoading(true);
    try {
      const result = await getNutritionAdvice(query, user);
      setAdvice(result);
      setWeeklyPlan(null);
    } catch (error) {
      toast.error("Errore nel recupero dei consigli");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateWeekly = async () => {
    setLoadingWeekly(true);
    const toastId = toast.loading("Generazione del piano nutrizionale settimanale in corso...");
    try {
      const plan = await generateWeeklyNutritionPlan(user);
      setWeeklyPlan(plan);
      setAdvice('');
      toast.success("Piano nutrizionale generato!", { id: toastId });
    } catch (error) {
      toast.error("Errore nella generazione del piano settimanale", { id: toastId });
    } finally {
      setLoadingWeekly(false);
    }
  };

  const saveWeeklyPlan = () => {
    if (!weeklyPlan) return;
    updateUserData({ nutritionPlan: weeklyPlan });
    toast.success("Piano alimentare aggiunto alla pianificazione!");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900">Alimentazione</h1>
          <p className="text-neutral-500">Piani alimentari e consigli nutrizionali personalizzati</p>
        </div>
        <button 
          onClick={handleGenerateWeekly}
          disabled={loadingWeekly}
          className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 flex items-center space-x-2"
        >
          {loadingWeekly ? (
            <span>Generazione...</span>
          ) : (
            <>
              <Plus className="w-5 h-5" />
              <span>Genera Piano Settimanale</span>
            </>
          )}
        </button>
      </header>

      <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm space-y-4">
        <h3 className="font-bold">Chiedi al Nutrizionista AI</h3>
        <div className="flex space-x-2">
          <input 
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Esempio: Vorrei un piano per definire i muscoli..."
            className="flex-1 p-4 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          <button 
            onClick={handleGetAdvice}
            disabled={loading}
            className="px-6 py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50"
          >
            {loading ? "Pensando..." : "Chiedi"}
          </button>
        </div>
      </div>

      {weeklyPlan && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-neutral-900">{weeklyPlan.planName}</h2>
            <button 
              onClick={saveWeeklyPlan}
              className="px-6 py-2 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-all"
            >
              Aggiungi alla Pianificazione
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {weeklyPlan.days.map((day: any, dIdx: number) => (
              <div key={dIdx} className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
                <h4 className="font-bold text-indigo-600 mb-4">{day.day}</h4>
                <div className="space-y-3">
                  {day.meals.map((meal: any, mIdx: number) => (
                    <div key={mIdx} className="text-sm">
                      <span className="font-bold text-neutral-700">{meal.type}:</span> {meal.content}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {advice && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-2xl border border-neutral-200 shadow-sm prose prose-indigo max-w-none"
        >
          <ReactMarkdown>{advice}</ReactMarkdown>
        </motion.div>
      )}

      {!advice && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {['Perdita Peso', 'Massa Muscolare', 'Mantenimento'].map((goal) => (
            <button 
              key={goal}
              onClick={() => {
                setQuery(`Crea un piano alimentare per: ${goal}`);
                // Auto trigger would be nice but let's keep it simple
              }}
              className="p-6 bg-white border border-neutral-200 rounded-2xl text-left hover:border-indigo-500 transition-all group"
            >
              <div className="p-3 bg-indigo-50 rounded-xl w-fit mb-4 group-hover:bg-indigo-100 transition-colors">
                <Utensils className="w-6 h-6 text-indigo-600" />
              </div>
              <h4 className="font-bold text-neutral-900">{goal}</h4>
              <p className="text-sm text-neutral-500 mt-2">Consigli specifici per {goal.toLowerCase()}.</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ChatView({ user, updateUserData, setView }: { user: User, updateUserData: any, setView: any }) {
  const [messages, setMessages] = useState<User['chatHistory']>(user.chatHistory || [
    { 
      role: 'ai', 
      text: `Ciao ${user.name}! Sono il tuo Personal Trainer AI. In base ai tuoi dati (Peso: ${user.weight}kg, Obiettivi: ${user.goals}), sono pronto a creare la tua scheda personalizzata. Vuoi iniziare?`,
      timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    updateUserData({ chatHistory: messages });
  }, [messages]);

  const handleGeneratePlan = async () => {
    setLoading(true);
    const toastId = toast.loading("Generazione della tua scheda personalizzata...");
    try {
      const plan = await generateWorkoutPlan(user, messages.map(m => ({ role: m.role, text: m.text })));
      const aiNow = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      const newMessages: User['chatHistory'] = [...messages, { 
        role: 'ai', 
        text: `Ecco la tua nuova scheda personalizzata: "${plan.planName}". Ho analizzato i tuoi obiettivi e le tue preferenze per creare questo percorso.`,
        timestamp: aiNow,
        plan: plan
      }];
      setMessages(newMessages);
      updateUserData({ chatHistory: newMessages });
      toast.success("Scheda generata con successo!", { id: toastId });
    } catch (error) {
      console.error("Error generating plan:", error);
      toast.error("Errore nella generazione della scheda", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    const messageText = input.trim();
    if (!messageText || loading) return;
    
    const now = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    const userMessage = { role: 'user' as const, text: messageText, timestamp: now };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const lowerInput = messageText.toLowerCase();
      const isPlanRequest = (lowerInput.includes('scheda') || 
                             lowerInput.includes('piano') || 
                             lowerInput.includes('programma') ||
                             lowerInput.includes('allenamento') ||
                             lowerInput.includes('workout')) &&
                            (lowerInput.includes('crea') || 
                             lowerInput.includes('genera') || 
                             lowerInput.includes('fai') ||
                             lowerInput.includes('nuov') ||
                             lowerInput.includes('prepara') ||
                             lowerInput.includes('proponi') ||
                             lowerInput.includes('voglio') ||
                             lowerInput.includes('serve'));

      if (isPlanRequest) {
        const plan = await generateWorkoutPlan(user, newMessages.map(m => ({ role: m.role, text: m.text })));
        const aiNow = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        const finalMessages: User['chatHistory'] = [...newMessages, { 
          role: 'ai', 
          text: `Ottimo! Ho preparato una proposta di scheda: "${plan.planName}". Ti piace? Puoi aggiungerla alla tua pianificazione cliccando il bottone qui sotto.`,
          timestamp: aiNow,
          plan: plan
        }];
        setMessages(finalMessages);
        updateUserData({ chatHistory: finalMessages });
      } else {
        const aiResponse = await chatWithTrainer(newMessages.map(m => ({ role: m.role, text: m.text })), user);
        const aiNow = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        const finalMessages: User['chatHistory'] = [...newMessages, { role: 'ai', text: aiResponse, timestamp: aiNow }];
        setMessages(finalMessages);
        updateUserData({ chatHistory: finalMessages });
      }
    } catch (error) {
      toast.error("Errore nella generazione della risposta");
    } finally {
      setLoading(false);
    }
  };

  const addPlanToPlanning = (plan: WorkoutPlan) => {
    updateUserData({ workoutPlan: plan });
    setView('planning');
    toast.success("Scheda aggiunta alla pianificazione!");
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto">
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900">AI Trainer Chat</h1>
          <p className="text-neutral-500">Parla con il tuo coach per personalizzare il tuo percorso</p>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={handleGeneratePlan}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Genera Scheda</span>
          </button>
          <button 
            onClick={() => {
              const initialMessage: User['chatHistory'][0] = { 
                role: 'ai', 
                text: `Ciao ${user.name}! Sono il tuo Personal Trainer AI. In base ai tuoi dati (Peso: ${user.weight}kg, Obiettivi: ${user.goals}), sono pronto a creare la tua scheda personalizzata. Vuoi iniziare?`,
                timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
              };
              setMessages([initialMessage]);
              updateUserData({ chatHistory: [initialMessage] });
              toast.success("Cronologia cancellata");
            }}
            className="text-xs text-red-500 hover:underline"
          >
            Cancella cronologia
          </button>
        </div>
      </header>

      <div className="flex-1 bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx} className={cn("flex flex-col", m.role === 'user' ? "items-end" : "items-start")}>
              <div className={cn(
                "max-w-[80%] p-4 rounded-2xl relative group",
                m.role === 'user' ? "bg-blue-600 text-white rounded-tr-none" : "bg-neutral-100 text-neutral-800 rounded-tl-none"
              )}>
                {m.text}
                {m.plan && (
                  <div className="mt-4 p-4 bg-white rounded-xl border border-neutral-200 shadow-sm text-neutral-900">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-bold text-sm">{m.plan.planName}</h4>
                      <Dumbbell className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="text-[10px] text-neutral-500 mb-3 space-y-1">
                      <p className="font-medium text-neutral-700">Focus sessioni:</p>
                      <ul className="list-disc list-inside">
                        {m.plan.workouts?.slice(0, 3).map((w, i) => (
                          <li key={i} className="truncate">{w.day}: {w.focus}</li>
                        ))}
                        {(m.plan.workouts?.length || 0) > 3 && <li>...e altre {(m.plan.workouts?.length || 0) - 3} sessioni</li>}
                      </ul>
                    </div>
                    {user.workoutPlan?.planName === m.plan.planName ? (
                      <button 
                        onClick={() => setView('planning')}
                        className="w-full py-2 bg-green-50 text-green-600 text-xs font-bold rounded-lg border border-green-200 hover:bg-green-100 transition-all flex items-center justify-center space-x-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Visualizza in Pianificazione</span>
                      </button>
                    ) : (
                      <button 
                        onClick={() => addPlanToPlanning(m.plan!)}
                        className="w-full py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-all flex items-center justify-center space-x-2"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Aggiungi alla Pianificazione</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 px-1">
                {m.timestamp}
              </span>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-neutral-100 p-4 rounded-2xl animate-pulse">
                Il coach sta scrivendo...
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-neutral-100 flex space-x-2">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Chiedi una scheda o fai una domanda..."
            className="flex-1 p-4 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button 
            onClick={handleSend}
            disabled={loading}
            className="p-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50"
          >
            <MessageSquare className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
