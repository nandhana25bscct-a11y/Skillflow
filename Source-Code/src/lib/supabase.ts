import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface CentreCourse {
  id: string;
  title: string;
  category: string;
  fee: number;
  duration: string;
  timing: string;
  eligibility: string;
}

export interface TrainingCentre {
  id: string;
  source: "sample" | "database";
  name: string;
  address: string;
  city: string;
  area: string;
  distance: number | null;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  reviewCount?: number;
  updatedAt?: string;
  tags: string[];
  image: string;
  courses: CentreCourse[];
  facilities: string[];
  certificate: string;
  phone: string;
  whatsapp: string;
  verified: boolean;
}
