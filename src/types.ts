export interface Job {
  id: string;
  title: string;
  description: string;
  budget: number;
  category: string;
  location: string;
  postedBy: string;
  postedByName: string;
  status: "open" | "assigned" | "completed";
  createdAt: any; // Firestore Timestamp
}

export interface Application {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  proposal: string;
  rate: number;
  status: "pending" | "accepted" | "rejected";
  createdAt: any; // Firestore Timestamp
}

export interface UserSession {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  verified: boolean;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  providerName: string;
  rating: number;
  createdAt: any; // Firestore Timestamp
}

export interface Order {
  id: string;
  serviceId: string;
  serviceName: string;
  price: number;
  customerId: string;
  customerName: string;
  status: "pending" | "confirmed" | "completed";
  notes: string;
  createdAt: any; // Firestore Timestamp
}
