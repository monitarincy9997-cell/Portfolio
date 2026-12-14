// MySQL connection pool for Amazon RDS. All queries use prepared statements (?).
const fs = require("fs");
const mysql = require("mysql2/promise");
const { SecretsManagerClient, GetSecretValueCommand } = require("@aws-sdk/client-secrets-manager");
const env = require("./env");

let poolPromise;

async function loadCredentials() {
  if (env.db.secretArn) {
    const client = new SecretsManagerClient({ region: env.region });
    const out = await client.send(new GetSecretValueCommand({ SecretId: env.db.secretArn }));
    const secret = JSON.parse(out.SecretString);
    return { user: secret.username, password: secret.password };
  }
  return { user: env.db.user, password: env.db.password };
}

function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      const { user, password } = await loadCredentials();
      const ssl = env.db.ssl
        ? { rejectUnauthorized: true, ...(env.db.sslCa ? { ca: fs.readFileSync(env.db.sslCa) } : {}) }
        : undefined;
      return mysql.createPool({
        host: env.db.host,
        port: env.db.port,
        user,
        password,
        database: env.db.name,
        waitForConnections: true,
        connectionLimit: 10,
        ssl,
      });
    })();
    poolPromise.catch(() => { poolPromise = undefined; }); // retry next time if setup failed
  }
  return poolPromise;
}

async function query(sql, params = []) {
  const pool = await getPool();
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = { query };
