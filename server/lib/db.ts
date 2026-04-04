import { Pool, QueryResult } from 'pg';

// Get DATABASE_URL from environment
// Netlify provides NETLIFY_DATABASE_URL for Neon
// Falls back to Supabase for backward compatibility during dev
const databaseUrl = process.env.NETLIFY_DATABASE_URL || 
                   process.env.DATABASE_URL || 
                   process.env.SUPABASE_URL;

// Log what we're using
if (databaseUrl) {
  console.log('✓ Database configured:', databaseUrl.substring(0, 30) + '...');
} else {
  console.warn('⚠️  No database URL found - queries will fail');
}

// Create a connection pool (lazy-loaded on first query)
let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    if (!databaseUrl) {
      throw new Error(
        'No database URL found. Set NETLIFY_DATABASE_URL, DATABASE_URL, or SUPABASE_URL'
      );
    }

    pool = new Pool({
      connectionString: databaseUrl,
      ssl: {
        rejectUnauthorized: false, // Required for Neon on Netlify
      },
    });

    pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
    });
  }

  return pool;
}

// Query function with error handling and timeout
export async function query<T = any>(
  text: string,
  params?: (string | number | boolean | null)[]
): Promise<QueryResult<T>> {
  const start = Date.now();

  try {
    console.log('🔄 Query starting:', { query: text.substring(0, 100) + '...', params });

    // Set timeout for database query (10 seconds)
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Database query timeout (10s)')), 10000)
    );

    const result = await Promise.race([
      getPool().query<T>(text, params),
      timeoutPromise
    ]);

    const duration = Date.now() - start;
    console.log('✓ Query executed', { duration: `${duration}ms`, rows: result.rowCount });
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    console.error('❌ Database query error:', {
      error: error instanceof Error ? error.message : String(error),
      duration: `${duration}ms`,
      query: text.substring(0, 100) + '...'
    });
    throw error;
  }
}

// Get a single row
export async function queryOne<T = any>(
  text: string,
  params?: (string | number | boolean | null)[]
): Promise<T | null> {
  const result = await query<T>(text, params);
  return result.rows[0] || null;
}

// Get multiple rows
export async function queryMany<T = any>(
  text: string,
  params?: (string | number | boolean | null)[]
): Promise<T[]> {
  const result = await query<T>(text, params);
  return result.rows;
}

export default getPool();
