const mysql = require("mysql2/promise")

// Create a connection pool
const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "", // Add your MySQL password here
  database: "fintrack",
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

// Test database connection
async function testConnection() {
  try {
    const connection = await pool.getConnection()
    console.log("Database connection successful")
    connection.release()
    return true
  } catch (error) {
    console.error("Database connection failed:", error)
    return false
  }
}

module.exports = {
  pool,
  testConnection,
}
