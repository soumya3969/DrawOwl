import { config } from 'dotenv';
import { resolve } from 'path';
import { Client } from 'pg';

config({ path: resolve(__dirname, '../../../../.env') });

const isNeon = process.env.DATABASE_URL?.includes('neon.tech');

async function seed() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: isNeon ? { rejectUnauthorized: false } : false,
  });

  await client.connect();
  console.log('Connected to database');

  try {
    const userId = '11111111-1111-1111-1111-111111111111';
    const workspaceId = '22222222-2222-2222-2222-222222222222';

    // Insert Demo User
    await client.query(`
      INSERT INTO users (id, email, name)
      VALUES ($1, 'demo@example.com', 'Demo User')
      ON CONFLICT (email) DO NOTHING
    `, [userId]);
    console.log('Demo user seeded');

    // Insert Demo Workspace
    await client.query(`
      INSERT INTO workspaces (id, name, slug, created_by)
      VALUES ($1, 'Demo Workspace', 'demo-workspace', $2)
      ON CONFLICT (slug) DO NOTHING
    `, [workspaceId, userId]);
    console.log('Demo workspace seeded');

    // Insert All 7 Mock Boards
    const mockBoards = [
      { id: 'b1111111-1111-1111-1111-111111111111', title: 'Product Roadmap Q1' },
      { id: 'b2222222-2222-2222-2222-222222222222', title: 'User Research Findings' },
      { id: 'b3333333-3333-3333-3333-333333333333', title: 'API Architecture' },
      { id: 'b4444444-4444-4444-4444-444444444444', title: 'Design System v2' },
      { id: 'b5555555-5555-5555-5555-555555555555', title: 'Sprint Planning' },
      { id: 'b6666666-6666-6666-6666-666666666666', title: 'Quick Sketch' },
      { id: 'b7777777-7777-7777-7777-777777777777', title: 'Meeting Notes' },
    ];

    for (const board of mockBoards) {
      await client.query(`
        INSERT INTO boards (id, workspace_id, title, created_by)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (id) DO NOTHING
      `, [board.id, workspaceId, board.title, userId]);
    }
    console.log('7 Mock boards seeded successfully!');

  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    await client.end();
  }
}

seed();
