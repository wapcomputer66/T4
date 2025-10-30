import Dexie, { Table } from 'dexie';

export interface User {
  id: string;
  email: string;
  name?: string;
  mobile?: string;
  address?: string;
  password: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Raiyat {
  id: string;
  name: string;
  color?: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandRecord {
  id: string;
  timestamp: string;
  jamabandiNumber?: string;
  khataNumber?: string;
  khesraNumber: string;
  rakwa?: string;
  uttar?: string;
  dakshin?: string;
  purab?: string;
  paschim?: string;
  remarks?: string;
  raiyatId: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  projectId: string;
  projectName?: string;
  totalAmount: number;
  receivedAmount: number;
  pendingAmount: number;
  paymentDate: string;
  status: 'pending' | 'partial' | 'completed';
  paymentType?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

class LocalDatabase extends Dexie {
  users!: Table<User>;
  projects!: Table<Project>;
  raiyat!: Table<Raiyat>;
  landRecords!: Table<LandRecord>;
  payments!: Table<Payment>;

  constructor() {
    super('LocalLandManagementDB');
    
    this.version(1).stores({
      users: '++id, email, name, mobile, address, password, createdAt, updatedAt',
      projects: '++id, name, userId, createdAt, updatedAt',
      raiyat: '++id, name, color, projectId, createdAt, updatedAt',
      landRecords: '++id, timestamp, jamabandiNumber, khataNumber, khesraNumber, rakwa, uttar, dakshin, purab, paschim, remarks, raiyatId, projectId, createdAt, updatedAt',
      payments: '++id, projectId, projectName, totalAmount, receivedAmount, pendingAmount, paymentDate, status, paymentType, description, createdAt, updatedAt'
    });
  }
}

const db = new LocalDatabase();

export const localCache = {
  // User operations
  async saveUser(user: User): Promise<void> {
    await db.users.put(user);
  },

  async getUser(userId: string): Promise<User | undefined> {
    return await db.users.get(userId);
  },

  async getUserByEmail(email: string): Promise<User | undefined> {
    return await db.users.where('email').equals(email).first();
  },

  // Project operations
  async saveProject(project: Project): Promise<void> {
    await db.projects.put(project);
  },

  async getProjects(userId: string): Promise<Project[]> {
    return await db.projects.where('userId').equals(userId).toArray();
  },

  async getProject(projectId: string): Promise<Project | undefined> {
    return await db.projects.get(projectId);
  },

  async deleteProject(projectId: string): Promise<void> {
    await db.projects.delete(projectId);
    // Also delete related data
    await db.raiyat.where('projectId').equals(projectId).delete();
    await db.landRecords.where('projectId').equals(projectId).delete();
    await db.payments.where('projectId').equals(projectId).delete();
  },

  // Raiyat operations
  async saveRaiyat(raiyat: Raiyat): Promise<void> {
    await db.raiyat.put(raiyat);
  },

  async getRaiyat(projectId: string): Promise<Raiyat[]> {
    return await db.raiyat.where('projectId').equals(projectId).toArray();
  },

  async getRaiyatById(raiyatId: string): Promise<Raiyat | undefined> {
    return await db.raiyat.get(raiyatId);
  },

  async deleteRaiyat(raiyatId: string): Promise<void> {
    await db.raiyat.delete(raiyatId);
    // Also delete related land records
    await db.landRecords.where('raiyatId').equals(raiyatId).delete();
  },

  // Land Record operations
  async saveLandRecord(record: LandRecord): Promise<void> {
    await db.landRecords.put(record);
  },

  async getLandRecords(projectId: string): Promise<LandRecord[]> {
    return await db.landRecords.where('projectId').equals(projectId).toArray();
  },

  async getLandRecord(recordId: string): Promise<LandRecord | undefined> {
    return await db.landRecords.get(recordId);
  },

  async deleteLandRecord(recordId: string): Promise<void> {
    await db.landRecords.delete(recordId);
  },

  // Payment operations
  async savePayment(payment: Payment): Promise<void> {
    await db.payments.put(payment);
  },

  async getPayments(userId: string): Promise<Payment[]> {
    // Get all projects for the user first
    const projects = await this.getProjects(userId);
    const projectIds = projects.map(p => p.id);
    
    // Get payments for these projects
    const payments: Payment[] = [];
    for (const projectId of projectIds) {
      const projectPayments = await db.payments.where('projectId').equals(projectId).toArray();
      payments.push(...projectPayments);
    }
    
    return payments;
  },

  async getProjectPayments(projectId: string): Promise<Payment[]> {
    return await db.payments.where('projectId').equals(projectId).toArray();
  },

  async getPayment(paymentId: string): Promise<Payment | undefined> {
    return await db.payments.get(paymentId);
  },

  async deletePayment(paymentId: string): Promise<void> {
    await db.payments.delete(paymentId);
  },

  // Initialize from server
  async initializeFromServer(userId: string): Promise<void> {
    try {
      // Fetch data from server
      const response = await fetch('/api/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Clear existing data
        await db.users.clear();
        await db.projects.clear();
        await db.raiyat.clear();
        await db.landRecords.clear();
        await db.payments.clear();
        
        // Load new data
        if (data.user) await this.saveUser(data.user);
        if (data.projects) {
          for (const project of data.projects) {
            await this.saveProject(project);
          }
        }
        if (data.raiyat) {
          for (const r of data.raiyat) {
            await this.saveRaiyat(r);
          }
        }
        if (data.landRecords) {
          for (const record of data.landRecords) {
            await this.saveLandRecord(record);
          }
        }
        if (data.payments) {
          for (const payment of data.payments) {
            await this.savePayment(payment);
          }
        }
      }
    } catch (error) {
      console.error('Failed to initialize from server:', error);
    }
  },

  // Clear all data
  async clearAll(): Promise<void> {
    await db.users.clear();
    await db.projects.clear();
    await db.raiyat.clear();
    await db.landRecords.clear();
    await db.payments.clear();
  }
};