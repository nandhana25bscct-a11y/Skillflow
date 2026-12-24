import type { TrainingCentre } from "../lib/supabase";

export const categories = [
  { name: "Computer & IT", icon: "laptop", color: "lavender" },
  { name: "Programming", icon: "code", color: "blue" },
  { name: "Tailoring", icon: "scissors", color: "peach" },
  { name: "Beauty & Makeup", icon: "sparkles", color: "rose" },
  { name: "Cooking & Baking", icon: "chef", color: "yellow" },
  { name: "Digital Marketing", icon: "chart", color: "mint" },
  { name: "Spoken English", icon: "message", color: "sky" },
  { name: "Photography", icon: "camera", color: "violet" },
  { name: "Electrical & Technical", icon: "zap", color: "orange" },
];

export const demoCentres: TrainingCentre[] = [
  {
    id: "sample-1", source: "sample", name: "Coimbatore Learning Studio", address: "RS Puram, Coimbatore, Tamil Nadu",
    city: "Coimbatore", area: "RS Puram", distance: 1.8, tags: ["Popular", "Beginner friendly"],
    image: "photo-1522202176988-66273c2fd55f", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate on completion (sample)",
    facilities: ["Wi-Fi", "Practice lab", "Weekend batches"],
    courses: [
      { id: "sample-1a", title: "Computer Basics", category: "Computer & IT", fee: 1800, duration: "4 weeks", timing: "Weekday & weekend batches", eligibility: "Open to all beginners" },
      { id: "sample-1b", title: "Web Design Foundations", category: "Programming", fee: 4200, duration: "8 weeks", timing: "Evening classes", eligibility: "Basic computer knowledge" },
      { id: "sample-1c", title: "Digital Marketing Basics", category: "Digital Marketing", fee: 2800, duration: "6 weeks", timing: "Weekend batches", eligibility: "Open to all beginners" },
    ],
  },
  {
    id: "sample-2", source: "sample", name: "Chennai Creative Skills Hub", address: "Adyar, Chennai, Tamil Nadu",
    city: "Chennai", area: "Adyar", distance: 3.2, tags: ["New courses"],
    image: "photo-1523240795612-9a054b0db644", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate details not confirmed",
    facilities: ["Small group classes", "Equipment access"],
    courses: [
      { id: "sample-2a", title: "Photography Essentials", category: "Photography", fee: 3500, duration: "6 weeks", timing: "Saturday & Sunday", eligibility: "Camera or smartphone" },
      { id: "sample-2b", title: "Spoken English", category: "Spoken English", fee: 1500, duration: "5 weeks", timing: "Morning & evening", eligibility: "Open to all beginners" },
    ],
  },
  {
    id: "sample-3", source: "sample", name: "Tiruppur Stitch & Style", address: "Avinashi Road, Tiruppur, Tamil Nadu",
    city: "Tiruppur", area: "Avinashi Road", distance: 2.4, tags: ["Hands-on learning"],
    image: "photo-1558618666-fcd25c85cd64", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate details not confirmed",
    facilities: ["Sewing machines", "Materials included"],
    courses: [
      { id: "sample-3a", title: "Tailoring for Beginners", category: "Tailoring", fee: 2400, duration: "8 weeks", timing: "Flexible batches", eligibility: "Open to all beginners" },
      { id: "sample-3b", title: "Garment Finishing", category: "Electrical & Technical", fee: 4800, duration: "10 weeks", timing: "Weekday batches", eligibility: "Basic stitching experience" },
    ],
  },
  {
    id: "sample-4", source: "sample", name: "Erode Home Chef Workshop", address: "Perundurai Road, Erode, Tamil Nadu",
    city: "Erode", area: "Perundurai Road", distance: 4.1, tags: ["Small batches"],
    image: "photo-1556911220-bff31c812dba", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate details not confirmed",
    facilities: ["Training kitchen", "Ingredients provided"],
    courses: [
      { id: "sample-4a", title: "Home Baking Basics", category: "Cooking & Baking", fee: 3200, duration: "4 weeks", timing: "Weekend batches", eligibility: "Open to all beginners" },
      { id: "sample-4b", title: "Everyday Cooking", category: "Cooking & Baking", fee: 1800, duration: "3 weeks", timing: "Morning batches", eligibility: "Open to all beginners" },
    ],
  },
  {
    id: "sample-5", source: "sample", name: "Coimbatore Beauty Skills Workshop", address: "Peelamedu, Coimbatore, Tamil Nadu",
    city: "Coimbatore", area: "Peelamedu", distance: 5.6, tags: ["Flexible schedule"],
    image: "photo-1487412720507-e7ab37603c6f", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate details not confirmed",
    facilities: ["Practice studio", "Tools provided"],
    courses: [
      { id: "sample-5a", title: "Everyday Makeup", category: "Beauty & Makeup", fee: 2900, duration: "4 weeks", timing: "Evening & weekend", eligibility: "Open to all beginners" },
    ],
  },
  {
    id: "sample-6", source: "sample", name: "Chennai Tech Practice Lab", address: "Velachery, Chennai, Tamil Nadu",
    city: "Chennai", area: "Velachery", distance: 6.3, tags: ["Project based"],
    image: "photo-1516321318423-f06f85e504b3", phone: "", whatsapp: "",
    verified: false, certificate: "Certificate details not confirmed",
    facilities: ["Computer lab", "Project practice", "Wi-Fi"],
    courses: [
      { id: "sample-6a", title: "Python for Beginners", category: "Programming", fee: 5000, duration: "10 weeks", timing: "Weekday evenings", eligibility: "Basic computer knowledge" },
      { id: "sample-6b", title: "Computer Essentials", category: "Computer & IT", fee: 1200, duration: "3 weeks", timing: "Morning & evening", eligibility: "Open to all beginners" },
    ],
  },
];
