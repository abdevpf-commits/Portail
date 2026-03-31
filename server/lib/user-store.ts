import * as fs from 'fs';
import * as path from 'path';

const USERS_FILE = path.join(__dirname, 'users-db.json');

interface User {
  id: string;
  generated_id: string;
  first_name: string;
  last_name: string;
  birth_date?: string;
  gender?: string;
  user_phone?: string;
  password: string;
  patrol_id?: string;
  role_id?: string;
  is_high_patrol?: boolean;
  guardian_first_name?: string;
  guardian_last_name?: string;
  guardian_relationship?: string;
  guardian_relationship_other?: string;
  guardian_cin?: string;
  father_phone?: string;
  mother_phone?: string;
  home_phone?: string;
  additional_info?: string;
  pdf_url?: string;
  qr_code_url?: string;
  created_at?: string;
}

// Load users from JSON file
function loadUsers(): User[] {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error loading users:', error);
  }
  return [];
}

// Save users to JSON file
function saveUsers(users: User[]): void {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
    console.log('✓ Users saved to database');
  } catch (error) {
    console.error('Error saving users:', error);
    throw error;
  }
}

// Generate unique ID
function generateUserId(): string {
  return `USER_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Generate member ID (E0001 for male, F0001 for female)
function generateMemberId(gender?: string): string {
  const users = loadUsers();
  const prefix = gender === 'female' ? 'F' : 'E';
  const count = users.filter(u => u.generated_id?.startsWith(prefix)).length + 1;
  return `${prefix}${String(count).padStart(4, '0')}`;
}

export const userStore = {
  // Get all users
  getAllUsers: (): User[] => {
    return loadUsers();
  },

  // Find user by first_name, last_name, and generated_id
  findUser: (first_name: string, last_name: string, generated_id: string): User | null => {
    const users = loadUsers();
    return users.find(u => 
      u.first_name === first_name && 
      u.last_name === last_name && 
      u.generated_id === generated_id
    ) || null;
  },

  // Find user by generated_id
  findUserById: (generated_id: string): User | null => {
    const users = loadUsers();
    return users.find(u => u.generated_id === generated_id) || null;
  },

  // Create new user (for registration)
  createUser: (userData: Partial<User>): User => {
    const users = loadUsers();
    
    const newUser: User = {
      id: generateUserId(),
      generated_id: generateMemberId(userData.gender),
      first_name: userData.first_name || '',
      last_name: userData.last_name || '',
      gender: userData.gender,
      birth_date: userData.birth_date,
      user_phone: userData.user_phone,
      password: userData.password || '',
      patrol_id: userData.patrol_id,
      role_id: userData.role_id,
      is_high_patrol: userData.is_high_patrol || false,
      guardian_first_name: userData.guardian_first_name,
      guardian_last_name: userData.guardian_last_name,
      guardian_relationship: userData.guardian_relationship,
      guardian_relationship_other: userData.guardian_relationship_other,
      guardian_cin: userData.guardian_cin,
      father_phone: userData.father_phone,
      mother_phone: userData.mother_phone,
      home_phone: userData.home_phone,
      additional_info: userData.additional_info,
      created_at: new Date().toISOString(),
    };

    users.push(newUser);
    saveUsers(users);
    console.log('✅ User created:', newUser.generated_id);
    return newUser;
  },

  // Update user
  updateUser: (id: string, updates: Partial<User>): User | null => {
    const users = loadUsers();
    const index = users.findIndex(u => u.generated_id === id);
    
    if (index === -1) {
      return null;
    }

    users[index] = { ...users[index], ...updates };
    saveUsers(users);
    console.log('✅ User updated:', id);
    return users[index];
  },
};
