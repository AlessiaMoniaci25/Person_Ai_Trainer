export interface User {
  id: string;
  email: string;
  password?: string;
  name: string;
  onboarded: boolean;
  weight?: number;
  height?: number;
  bmi?: number;
  goals?: string;
  problems?: string;
  equipment?: string;
  workoutPlan?: WorkoutPlan;
  nutritionPlan?: NutritionPlan;
  chatHistory?: { role: 'user' | 'ai', text: string, timestamp: string, plan?: WorkoutPlan }[];
  completedExercises?: string[]; // IDs of exercises completed: "day-exerciseName-date"
  weightHistory?: { date: string; weight: number }[];
  activityHistory?: { date: string; completedCount: number }[];
}

export interface WorkoutPlan {
  planName: string;
  workouts: DayWorkout[];
}

export interface DayWorkout {
  day: string;
  focus: string;
  exercises: Exercise[];
}

export interface Exercise {
  name: string;
  reps: string;
  sets: string;
  description: string;
}

export interface NutritionPlan {
  planName: string;
  days: DayNutrition[];
}

export interface DayNutrition {
  day: string;
  meals: Meal[];
}

export interface Meal {
  type: string;
  content: string;
}
