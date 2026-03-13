const express = require("express")
const mysql = require("mysql2/promise")
const bcrypt = require("bcrypt")
const bodyParser = require("body-parser")
const path = require("path")
const session = require("express-session")
const cors = require("cors")

const app = express()
const PORT = process.env.PORT || 3000

// Middleware
app.use(cors())
app.use(bodyParser.urlencoded({ extended: true })) // Only use URL-encoded parser
app.use(express.static(path.join(__dirname, ".")))
app.use(
  session({
    secret: "fintrack-secret-key",
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }, // 24 hours
  }),
)

// Database connection pool
const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "root", // Add your MySQL password here
  database: "fintrack",
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

// Initialize categories if they don't exist
async function initializeCategories() {
  try {
    const categories = ["food", "rent", "education", "needs", "entertainment", "miscellaneous"]
    const connection = await pool.getConnection()

    for (const category of categories) {
      await connection.execute("INSERT IGNORE INTO categories (name) VALUES (?)", [category])
    }

    connection.release()
    console.log("Categories initialized")
  } catch (error) {
    console.error("Error initializing categories:", error)
  }
}

// Authentication middleware
function isAuthenticated(req, res, next) {
  if (req.session.userId) {
    return next()
  }
  res.status(401).send("Not authenticated")
}

// User registration
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body

    if (!name || !email || !password) {
      return res.status(400).send("All fields are required")
    }

    // Check if user already exists
    const connection = await pool.getConnection()
    const [existingUsers] = await connection.execute("SELECT * FROM users WHERE email = ?", [email])

    if (existingUsers.length > 0) {
      connection.release()
      return res.status(400).send("Email already in use")
    }

    // Hash password
    const saltRounds = 10
    const passwordHash = await bcrypt.hash(password, saltRounds)

    // Insert new user
    const [result] = await connection.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)", [
      name,
      email,
      passwordHash,
    ])

    // Create initial dashboard entry
    await connection.execute("INSERT INTO dashboard (user_id, last_month_change) VALUES (?, ?)", [result.insertId, 0])

    connection.release()

    res.status(201).send("User registered successfully")
  } catch (error) {
    console.error("Error during signup:", error)
    res.status(500).send("Server error during registration")
  }
})

// User login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).send("Email and password are required")
    }

    const connection = await pool.getConnection()
    const [users] = await connection.execute("SELECT * FROM users WHERE email = ?", [email])

    connection.release()

    if (users.length === 0) {
      return res.status(401).send("Invalid email or password")
    }

    const user = users[0]
    const passwordMatch = await bcrypt.compare(password, user.password_hash)

    if (!passwordMatch) {
      return res.status(401).send("Invalid email or password")
    }

    // Set session
    req.session.userId = user.id
    req.session.userName = user.name
    req.session.userEmail = user.email

    res.send("success")
  } catch (error) {
    console.error("Error during login:", error)
    res.status(500).send("Server error during login")
  }
})

// Logout
app.post("/api/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).send("Error logging out")
    }
    res.send("success")
  })
})

// Get user profile
app.get("/api/user", isAuthenticated, async (req, res) => {
  try {
    const connection = await pool.getConnection()
    const [users] = await connection.execute("SELECT id, name, email FROM users WHERE id = ?", [req.session.userId])

    connection.release()

    if (users.length === 0) {
      return res.status(404).send("User not found")
    }

    const user = users[0]
    res.send(`${user.id}|${user.name}|${user.email}`)
  } catch (error) {
    console.error("Error fetching user profile:", error)
    res.status(500).send("Server error")
  }
})

// Update user profile
app.post("/api/user/update", isAuthenticated, async (req, res) => {
  try {
    const { name, email } = req.body

    if (!name || !email) {
      return res.status(400).send("Name and email are required")
    }

    const connection = await pool.getConnection()
    await connection.execute("UPDATE users SET name = ?, email = ? WHERE id = ?", [name, email, req.session.userId])

    connection.release()

    // Update session
    req.session.userName = name
    req.session.userEmail = email

    res.send("success")
  } catch (error) {
    console.error("Error updating user profile:", error)
    res.status(500).send("Server error")
  }
})

// Change password
app.post("/api/user/password", isAuthenticated, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) {
      return res.status(400).send("Current and new passwords are required")
    }

    const connection = await pool.getConnection()
    const [users] = await connection.execute("SELECT password_hash FROM users WHERE id = ?", [req.session.userId])

    if (users.length === 0) {
      connection.release()
      return res.status(404).send("User not found")
    }

    const passwordMatch = await bcrypt.compare(currentPassword, users[0].password_hash)

    if (!passwordMatch) {
      connection.release()
      return res.status(401).send("Current password is incorrect")
    }

    // Hash new password
    const saltRounds = 10
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds)

    await connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", [newPasswordHash, req.session.userId])

    connection.release()

    res.send("success")
  } catch (error) {
    console.error("Error changing password:", error)
    res.status(500).send("Server error")
  }
})

// Get categories
app.get("/api/categories", async (req, res) => {
  try {
    const connection = await pool.getConnection()
    const [categories] = await connection.execute("SELECT * FROM categories")
    connection.release()

    // Format as pipe-separated string
    const categoriesStr = categories.map((cat) => `${cat.id}|${cat.name}`).join(",")
    res.send(categoriesStr)
  } catch (error) {
    console.error("Error fetching categories:", error)
    res.status(500).send("Server error")
  }
})

// Create transaction
app.post("/api/transactions/add", isAuthenticated, async (req, res) => {
  try {
    const { description, amount, category, type, date, notes } = req.body

    if (!description || !amount || !category || !type || !date) {
      return res.status(400).send("Missing required fields")
    }

    const connection = await pool.getConnection()

    // Get category ID
    const [categories] = await connection.execute("SELECT id FROM categories WHERE name = ?", [category])

    if (categories.length === 0) {
      connection.release()
      return res.status(400).send("Invalid category")
    }

    const categoryId = categories[0].id

    // Insert transaction
    const [result] = await connection.execute(
      "INSERT INTO transactions (user_id, description, amount, category_id, type, transaction_date) VALUES (?, ?, ?, ?, ?, ?)",
      [req.session.userId, description, amount, categoryId, type, date],
    )

    connection.release()

    res.status(201).send("success")
  } catch (error) {
    console.error("Error creating transaction:", error)
    res.status(500).send("Server error")
  }
})

// Get transactions
app.get("/api/transactions", isAuthenticated, async (req, res) => {
  try {
    const connection = await pool.getConnection()
    const [transactions] = await connection.execute(
      `SELECT t.id, t.description, t.amount, c.name as category, t.type, t.transaction_date, t.created_at
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?
       ORDER BY t.transaction_date DESC`,
      [req.session.userId],
    )

    connection.release()

    // Format as pipe-separated string
    const transactionsStr = transactions
      .map((t) => `${t.id}|${t.description}|${t.amount}|${t.category}|${t.type}|${t.transaction_date}|${t.created_at}`)
      .join(",")

    res.send(transactionsStr)
  } catch (error) {
    console.error("Error fetching transactions:", error)
    res.status(500).send("Server error")
  }
})

// Update transaction
app.post("/api/transactions/update", isAuthenticated, async (req, res) => {
  try {
    const { id, description, amount, category, type, date } = req.body

    if (!id || !description || !amount || !category || !type || !date) {
      return res.status(400).send("Missing required fields")
    }

    const connection = await pool.getConnection()

    // Check if transaction belongs to user
    const [transactions] = await connection.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", [
      id,
      req.session.userId,
    ])

    if (transactions.length === 0) {
      connection.release()
      return res.status(404).send("Transaction not found")
    }

    // Get category ID
    const [categories] = await connection.execute("SELECT id FROM categories WHERE name = ?", [category])

    if (categories.length === 0) {
      connection.release()
      return res.status(400).send("Invalid category")
    }

    const categoryId = categories[0].id

    // Update transaction
    await connection.execute(
      "UPDATE transactions SET description = ?, amount = ?, category_id = ?, type = ?, transaction_date = ? WHERE id = ?",
      [description, amount, categoryId, type, date, id],
    )

    connection.release()

    res.send("success")
  } catch (error) {
    console.error("Error updating transaction:", error)
    res.status(500).send("Server error")
  }
})

// Delete transaction
app.post("/api/transactions/delete", isAuthenticated, async (req, res) => {
  try {
    const { id } = req.body

    if (!id) {
      return res.status(400).send("Transaction ID is required")
    }

    const connection = await pool.getConnection()

    // Check if transaction belongs to user
    const [transactions] = await connection.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", [
      id,
      req.session.userId,
    ])

    if (transactions.length === 0) {
      connection.release()
      return res.status(404).send("Transaction not found")
    }

    // Delete transaction
    await connection.execute("DELETE FROM transactions WHERE id = ?", [id])

    connection.release()

    res.send("success")
  } catch (error) {
    console.error("Error deleting transaction:", error)
    res.status(500).send("Server error")
  }
})

// Create budget
app.post("/api/budgets/add", isAuthenticated, async (req, res) => {
  try {
    const { category, amount } = req.body

    if (!category || !amount) {
      return res.status(400).send("Category and amount are required")
    }

    const connection = await pool.getConnection()

    // Get category ID
    const [categories] = await connection.execute("SELECT id FROM categories WHERE name = ?", [category])

    if (categories.length === 0) {
      connection.release()
      return res.status(400).send("Invalid category")
    }

    const categoryId = categories[0].id

    // Check if budget already exists for this category
    const [existingBudgets] = await connection.execute("SELECT * FROM budgets WHERE user_id = ? AND category_id = ?", [
      req.session.userId,
      categoryId,
    ])

    if (existingBudgets.length > 0) {
      // Update existing budget
      await connection.execute("UPDATE budgets SET amount = ? WHERE user_id = ? AND category_id = ?", [
        amount,
        req.session.userId,
        categoryId,
      ])
    } else {
      // Create new budget
      await connection.execute("INSERT INTO budgets (user_id, category_id, amount) VALUES (?, ?, ?)", [
        req.session.userId,
        categoryId,
        amount,
      ])
    }

    connection.release()

    res.send("success")
  } catch (error) {
    console.error("Error creating/updating budget:", error)
    res.status(500).send("Server error")
  }
})

// Get budgets
app.get("/api/budgets", isAuthenticated, async (req, res) => {
  try {
    const connection = await pool.getConnection()
    const [budgets] = await connection.execute(
      `SELECT b.id, c.name as category, b.amount, b.created_at
       FROM budgets b
       JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = ?`,
      [req.session.userId],
    )

    connection.release()

    // Format as pipe-separated string
    const budgetsStr = budgets.map((b) => `${b.id}|${b.category}|${b.amount}|${b.created_at}`).join(",")

    res.send(budgetsStr)
  } catch (error) {
    console.error("Error fetching budgets:", error)
    res.status(500).send("Server error")
  }
})

// Delete budget
app.post("/api/budgets/delete", isAuthenticated, async (req, res) => {
  try {
    const { id } = req.body

    if (!id) {
      return res.status(400).send("Budget ID is required")
    }

    const connection = await pool.getConnection()

    // Check if budget belongs to user
    const [budgets] = await connection.execute("SELECT * FROM budgets WHERE id = ? AND user_id = ?", [
      id,
      req.session.userId,
    ])

    if (budgets.length === 0) {
      connection.release()
      return res.status(404).send("Budget not found")
    }

    // Delete budget
    await connection.execute("DELETE FROM budgets WHERE id = ?", [id])

    connection.release()

    res.send("success")
  } catch (error) {
    console.error("Error deleting budget:", error)
    res.status(500).send("Server error")
  }
})

// Get dashboard data
app.get("/api/dashboard", isAuthenticated, async (req, res) => {
  try {
    const connection = await pool.getConnection()

    // Get dashboard data
    const [dashboards] = await connection.execute("SELECT * FROM dashboard WHERE user_id = ?", [req.session.userId])

    if (dashboards.length === 0) {
      // Create dashboard if it doesn't exist
      await connection.execute("INSERT INTO dashboard (user_id, last_month_change) VALUES (?, ?)", [
        req.session.userId,
        0,
      ])

      connection.release()

      return res.send("0")
    }

    // Get total income and expenses for current month
    const currentDate = new Date()
    const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
    const lastDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)

    const [incomeResult] = await connection.execute(
      `SELECT SUM(amount) as total
       FROM transactions
       WHERE user_id = ? AND type = 'income' AND transaction_date BETWEEN ? AND ?`,
      [req.session.userId, firstDayOfMonth, lastDayOfMonth],
    )

    const [expenseResult] = await connection.execute(
      `SELECT SUM(amount) as total
       FROM transactions
       WHERE user_id = ? AND type = 'expense' AND transaction_date BETWEEN ? AND ?`,
      [req.session.userId, firstDayOfMonth, lastDayOfMonth],
    )

    const income = incomeResult[0].total || 0
    const expenses = expenseResult[0].total || 0
    const balance = income - expenses

    // Get expenses by category
    const [expensesByCategory] = await connection.execute(
      `SELECT c.name as category, SUM(t.amount) as total
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.transaction_date BETWEEN ? AND ?
       GROUP BY t.category_id`,
      [req.session.userId, firstDayOfMonth, lastDayOfMonth],
    )

    connection.release()

    // Format as pipe-separated string
    const dashboardData = `${dashboards[0].last_month_change}|${income}|${expenses}|${balance}`

    // Format expenses by category
    const expensesByCategoryStr = expensesByCategory.map((e) => `${e.category}|${e.total}`).join(",")

    res.send(`${dashboardData}|${expensesByCategoryStr}`)
  } catch (error) {
    console.error("Error fetching dashboard data:", error)
    res.status(500).send("Server error")
  }
})

// Serve the main HTML file for all routes (for SPA)
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"))
})

// Initialize the server
async function startServer() {
  try {
    // Initialize categories
    await initializeCategories()

    // Start the server
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  } catch (error) {
    console.error("Error starting server:", error)
  }
}

startServer()
