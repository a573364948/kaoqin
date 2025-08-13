import { getDb } from '../lib/db';

async function testEmployeeAPI() {
  try {
    console.log('Testing employee API endpoints...');
    
    // Test database connection
    const db = await getDb();
    console.log('✓ Database connection successful');
    
    // Test squads table
    const squads = await db.all('SELECT * FROM squads LIMIT 5');
    console.log(`✓ Found ${squads.length} squads`);
    
    // Test teams table
    const teams = await db.all('SELECT * FROM teams LIMIT 5');
    console.log(`✓ Found ${teams.length} teams`);
    
    // Test employees table
    const employees = await db.all('SELECT * FROM employees LIMIT 5');
    console.log(`✓ Found ${employees.length} employees`);
    
    // Test employee query with joins
    const employeesWithDetails = await db.all(`
      SELECT e.*, s.name as squad_name, t.name as team_name
      FROM employees e
      LEFT JOIN squads s ON e.squad_id = s.id
      LEFT JOIN teams t ON e.team_id = t.id
      LIMIT 5
    `);
    console.log(`✓ Found ${employeesWithDetails.length} employees with details`);
    
    if (employeesWithDetails.length > 0) {
      console.log('Sample employee:', employeesWithDetails[0]);
    }
    
    console.log('All tests passed!');
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testEmployeeAPI();
