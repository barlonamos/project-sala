/**
 * SALA Seed Data Utility
 * 
 * This script creates pre-populated test accounts for development.
 * 
 * USAGE:
 * 1. Open login.html in your browser
 * 2. Open browser console (F12)
 * 3. Copy and paste this entire file into the console
 * 4. Run: seedData()
 * 5. Accounts will be created and you can log in with them
 */

function seedData() {
  console.log('Seeding SALA with test accounts...');
  
  const seedAccounts = [
    // Student accounts
    {
      uid: 'seed_student_1',
      email: 'ian.muriithi@sala.ac.ke',
      password: 'password123',
      firstName: 'Ian',
      lastName: 'Muriithi',
      name: 'Ian Muriithi',
      studentId: 'PA106/G/17497/22',
      role: 'student',
      year: 'Year 3',
      programme: 'Software Engineering',
      enrolledSubjects: ['ds', 'algo', 'db', 'oop', 'net', 'os'],
      initials: 'IM',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    },
    {
      uid: 'seed_student_2',
      email: 'joyce.wanjiku@sala.ac.ke',
      password: 'password123',
      firstName: 'Joyce',
      lastName: 'Wanjiku',
      name: 'Joyce Wanjiku',
      studentId: 'CT102/G/16083/22',
      role: 'student',
      year: 'Year 3',
      programme: 'Computer Science',
      enrolledSubjects: ['ds', 'algo', 'db', 'oop'],
      initials: 'JW',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    },
    {
      uid: 'seed_student_3',
      email: 'brian.kiptonui@sala.ac.ke',
      password: 'password123',
      firstName: 'Brian',
      lastName: 'Kiptonui',
      name: 'Brian Kiptonui',
      studentId: 'CT101/G/16960/22',
      role: 'student',
      year: 'Year 3',
      programme: 'Computer Science',
      enrolledSubjects: ['ds', 'algo', 'db', 'oop', 'net'],
      initials: 'BK',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    },
    
    // Lecturer account
    {
      uid: 'seed_lecturer_1',
      email: 'dr.mwangi@sala.ac.ke',
      password: 'lecturer123',
      firstName: 'Ephantus',
      lastName: 'Mwangi',
      name: 'Dr. Ephantus Mwangi',
      studentId: '',
      role: 'lecturer',
      year: '',
      programme: 'Computer Science Department',
      enrolledSubjects: [],
      initials: 'EM',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    },
    
    // Admin account
    {
      uid: 'seed_admin_1',
      email: 'admin@sala.ac.ke',
      password: 'admin123',
      firstName: 'System',
      lastName: 'Administrator',
      name: 'System Administrator',
      studentId: '',
      role: 'admin',
      year: '',
      programme: 'System Administration',
      enrolledSubjects: [],
      initials: 'SA',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    }
  ];

  // Save to localStorage
  const usersKey = 'sala_registered_users';
  const existing = JSON.parse(localStorage.getItem(usersKey) || '[]');
  
  // Remove existing seed accounts to avoid duplicates
  const filtered = existing.filter(u => !u.uid.startsWith('seed_'));
  
  // Add new seed accounts
  const updated = [...filtered, ...seedAccounts];
  localStorage.setItem(usersKey, JSON.stringify(updated));
  
  console.log(`✅ ${seedAccounts.length} test accounts created!`);
  console.log('\n📋 Available Accounts:\n');
  
  seedAccounts.forEach(acc => {
    console.log(`${acc.role.toUpperCase()}: ${acc.email} / ${acc.password}`);
  });
  
  console.log('\n💡 Tip: You can now login with any of these accounts!');
  console.log('🔄 To reset, run: clearSeedData()');
  
  return seedAccounts;
}

function clearSeedData() {
  const usersKey = 'sala_registered_users';
  const existing = JSON.parse(localStorage.getItem(usersKey) || '[]');
  const filtered = existing.filter(u => !u.uid.startsWith('seed_'));
  localStorage.setItem(usersKey, JSON.stringify(filtered));
  console.log('🗑️ Seed data cleared!');
}

function listAllUsers() {
  const usersKey = 'sala_registered_users';
  const users = JSON.parse(localStorage.getItem(usersKey) || '[]');
  
  console.log(`\n👥 Total registered users: ${users.length}\n`);
  
  users.forEach((u, i) => {
    console.log(`${i+1}. ${u.name} (${u.email}) - ${u.role}`);
  });
  
  return users;
}

// Show instructions
console.log('%c🎓 SALA Seed Data Utility', 'font-size: 16px; font-weight: bold; color: #3d5afe');
console.log('%cRun: seedData()', 'font-size: 14px; color: #00bfa6');
console.log('Creates test accounts for development\n');
