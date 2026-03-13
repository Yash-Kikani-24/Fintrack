import { Chart } from "@/components/ui/chart"

// Add this to the top of the file if not already present
if (typeof $ === "undefined") {
  var $ = window.jQuery // Or any other way to make jQuery available
}

// Initialize AngularJS application
var app = angular.module("dashboardApp", [])

// Dashboard controller
app.controller("DashboardController", ($scope, $http) => {
  // User data
  $scope.user = {
    name: "Loading...",
    email: "",
    avatar: "/placeholder.svg?height=40&width=40",
    memberSince: "January 2025",
    transactionCount: 0,
    budgetCount: 0,
    goalCount: 0,
  }

  // Modal state
  $scope.modals = {
    profile: false,
    addTransaction: false,
    addBudget: false,
    addGoal: false,
    contributeGoal: false,
    notifications: false,
  }

  // Load user data
  $scope.loadUserData = () => {
    $http
      .get("/api/user")
      .then((response) => {
        if (response.data) {
          const userData = response.data.split("|")
          if (userData.length >= 3) {
            $scope.user.id = userData[0]
            $scope.user.name = userData[1]
            $scope.user.email = userData[2]

            // Load transactions, budgets, and goals counts
            $scope.loadTransactionsCount()
            $scope.loadBudgetsCount()
            $scope.loadGoalsCount()
          } else {
            console.error("Invalid user data format")
            window.location.href = "index.html"
          }
        } else {
          console.error("Failed to load user data")
          window.location.href = "index.html"
        }
      })
      .catch((error) => {
        console.error("Error loading user data:", error)
        window.location.href = "index.html"
      })
  }

  // Load transactions count
  $scope.loadTransactionsCount = () => {
    $http
      .get("/api/transactions")
      .then((response) => {
        if (response.data) {
          const transactionsData = response.data.split(",")
          $scope.allTransactions = []

          transactionsData.forEach((transactionStr) => {
            if (transactionStr) {
              const transactionData = transactionStr.split("|")
              if (transactionData.length >= 6) {
                const transaction = {
                  id: transactionData[0],
                  description: transactionData[1],
                  amount: Number.parseFloat(transactionData[2]),
                  category: transactionData[3],
                  type: transactionData[4],
                  transaction_date: transactionData[5],
                  created_at: transactionData[6] || new Date().toISOString(),
                  formattedDate: formatDate(new Date(transactionData[5])),
                }
                $scope.allTransactions.push(transaction)
              }
            }
          })

          $scope.user.transactionCount = $scope.allTransactions.length
          $scope.recentTransactions = $scope.allTransactions.slice(0, 5)

          // Update summary data
          $scope.updateSummaryData()
        }
      })
      .catch((error) => {
        console.error("Error loading transactions:", error)
      })
  }

  // Format date for display
  function formatDate(date) {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (date.toDateString() === today.toDateString()) {
      return "Today"
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Yesterday"
    } else {
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    }
  }

  // Load budgets count
  $scope.loadBudgetsCount = () => {
    $http
      .get("/api/budgets")
      .then((response) => {
        if (response.data) {
          const budgetsData = response.data.split(",")
          $scope.budgets = []

          budgetsData.forEach((budgetStr) => {
            if (budgetStr) {
              const budgetData = budgetStr.split("|")
              if (budgetData.length >= 3) {
                const budget = {
                  id: budgetData[0],
                  category: budgetData[1],
                  amount: Number.parseFloat(budgetData[2]),
                  created_at: budgetData[3] || new Date().toISOString(),
                  spent: 0, // Will be calculated
                }
                $scope.budgets.push(budget)
              }
            }
          })

          $scope.user.budgetCount = $scope.budgets.length

          // Update budget spending
          $scope.updateBudgetSpending()
        }
      })
      .catch((error) => {
        console.error("Error loading budgets:", error)
      })
  }

  // Load goals count
  $scope.loadGoalsCount = () => {
    // In a real app, you would have an API endpoint for goals
    // For now, we'll use the static data
    $scope.user.goalCount = $scope.goals.length
  }

  // Close all modals
  $scope.closeModals = () => {
    for (var key in $scope.modals) {
      $scope.modals[key] = false
    }
  }

  // Show profile modal
  $scope.showProfileModal = () => {
    $scope.closeModals()
    $scope.modals.profile = true
  }

  // Edit profile
  $scope.editProfile = () => {
    $scope.closeModals()
    $scope.setActiveTab("settings")
  }

  // Mobile sidebar toggle
  $scope.sidebarActive = false
  $scope.toggleSidebar = () => {
    $scope.sidebarActive = !$scope.sidebarActive
  }

  // Set active tab
  $scope.activeTab = "overview"
  $scope.setActiveTab = (tab) => {
    $scope.activeTab = tab
    $scope.sidebarActive = false

    // Initialize charts when switching to reports tab
    if (tab === "reports") {
      setTimeout(() => {
        initReportChart()
      }, 100)
    }
  }

  // Format currency
  $scope.formatCurrency = (amount) => "$" + amount.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, "$&,")

  // Summary data
  $scope.summaryData = {
    balance: 0,
    income: 0,
    expenses: 0,
    savings: 0,
  }

  // Update summary data
  $scope.updateSummaryData = () => {
    let income = 0
    let expenses = 0

    $scope.allTransactions.forEach((transaction) => {
      if (transaction.type === "income") {
        income += Number.parseFloat(transaction.amount)
      } else {
        expenses += Number.parseFloat(transaction.amount)
      }
    })

    $scope.summaryData.income = income
    $scope.summaryData.expenses = expenses
    $scope.summaryData.savings = income - expenses
    $scope.summaryData.balance = 5000 + $scope.summaryData.savings // Starting balance + savings
  }

  // Recent transactions
  $scope.recentTransactions = []

  // All transactions
  $scope.allTransactions = []

  // Transaction filter
  $scope.transactionFilter = {
    category: "",
    period: "all",
  }

  // Filter transactions
  $scope.filterTransactions = (transaction) => {
    // Filter by category
    if ($scope.transactionFilter.category && transaction.category !== $scope.transactionFilter.category) {
      return false
    }

    // Filter by period (simplified for demo)
    if ($scope.transactionFilter.period === "day" && transaction.formattedDate !== "Today") {
      return false
    }
    if ($scope.transactionFilter.period === "week" && !["Today", "Yesterday"].includes(transaction.formattedDate)) {
      return false
    }
    if (
      $scope.transactionFilter.period === "month" &&
      transaction.formattedDate.includes("May") === false &&
      !["Today", "Yesterday"].includes(transaction.formattedDate)
    ) {
      return false
    }

    return true
  }

  // Transaction form
  $scope.transactionForm = {
    description: "",
    amount: 0,
    type: "expense",
    category: "food",
    date: new Date(),
    notes: "",
  }

  // Show add transaction modal
  $scope.showAddTransactionModal = () => {
    $scope.closeModals()
    $scope.editingTransaction = null
    $scope.transactionForm = {
      description: "",
      amount: 0,
      type: "expense",
      category: "food",
      date: new Date(),
      notes: "",
    }
    $scope.modals.addTransaction = true
  }

  // Edit transaction
  $scope.editTransaction = (transaction) => {
    $scope.closeModals()
    $scope.editingTransaction = transaction
    $scope.transactionForm = {
      description: transaction.description,
      amount: Math.abs(transaction.amount),
      type: transaction.type,
      category: transaction.category,
      date: new Date(transaction.transaction_date), // Parse the date string
      notes: transaction.notes || "",
    }
    $scope.modals.addTransaction = true
  }

  // Save transaction
  $scope.saveTransaction = () => {
    const transactionData = {
      description: $scope.transactionForm.description,
      amount: Number.parseFloat($scope.transactionForm.amount),
      type: $scope.transactionForm.type,
      category: $scope.transactionForm.category,
      date: $scope.transactionForm.date.toISOString().split("T")[0], // Format as YYYY-MM-DD
      notes: $scope.transactionForm.notes || "",
    }

    if ($scope.editingTransaction) {
      // Update existing transaction
      $http({
        method: "POST",
        url: "/api/transactions/update",
        data: $.param({
          id: $scope.editingTransaction.id,
          ...transactionData,
        }),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      })
        .then((response) => {
          if (response.data === "success") {
            // Reload transactions
            $scope.loadTransactionsCount()

            // Close modal
            $scope.closeModals()

            // Show notification
            alert("Transaction updated successfully!")
          } else {
            alert("Failed to update transaction")
          }
        })
        .catch((error) => {
          console.error("Error updating transaction:", error)
          alert("Error updating transaction: " + (error.data || "Unknown error"))
        })
    } else {
      // Add new transaction
      $http({
        method: "POST",
        url: "/api/transactions/add",
        data: $.param(transactionData),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      })
        .then((response) => {
          if (response.data === "success") {
            // Reload transactions
            $scope.loadTransactionsCount()

            // Close modal
            $scope.closeModals()

            // Show notification
            alert("Transaction added successfully!")
          } else {
            alert("Failed to add transaction")
          }
        })
        .catch((error) => {
          console.error("Error adding transaction:", error)
          alert("Error adding transaction: " + (error.data || "Unknown error"))
        })
    }
  }

  // Delete transaction
  $scope.deleteTransaction = (transaction) => {
    if (confirm("Are you sure you want to delete this transaction?")) {
      $http({
        method: "POST",
        url: "/api/transactions/delete",
        data: $.param({ id: transaction.id }),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      })
        .then((response) => {
          if (response.data === "success") {
            // Reload transactions
            $scope.loadTransactionsCount()

            // Show notification
            alert("Transaction deleted successfully!")
          } else {
            alert("Failed to delete transaction")
          }
        })
        .catch((error) => {
          console.error("Error deleting transaction:", error)
          alert("Error deleting transaction: " + (error.data || "Unknown error"))
        })
    }
  }

  // Get category icon
  function getCategoryIcon(category) {
    var icons = {
      food: "🍎",
      shopping: "🛒",
      transport: "🚗",
      entertainment: "🎬",
      income: "💰",
      utilities: "💡",
      health: "🏋️",
      other: "📝",
    }
    return icons[category.toLowerCase()] || "📝"
  }

  // Budgets
  $scope.budgets = []

  // Update budget spending
  $scope.updateBudgetSpending = () => {
    // Reset all spent amounts
    $scope.budgets.forEach((budget) => {
      budget.spent = 0
    })

    // Calculate spent amount for each budget
    $scope.allTransactions.forEach((transaction) => {
      if (transaction.type === "expense") {
        const category = transaction.category
        const budget = $scope.budgets.find((b) => b.category.toLowerCase() === category.toLowerCase())

        if (budget) {
          budget.spent += Number.parseFloat(transaction.amount)
        }
      }
    })
  }

  // Budget filter
  $scope.budgetFilter = {
    period: "month",
  }

  // Get budget percentage
  $scope.getBudgetPercentage = (budget) => Math.min(Math.round((budget.spent / budget.amount) * 100), 100)

  // Get budget color
  $scope.getBudgetColor = (budget) => {
    var percentage = $scope.getBudgetPercentage(budget)
    if (percentage < 50) {
      return "#27ae60" // Green
    } else if (percentage < 80) {
      return "#f39c12" // Orange
    } else {
      return "#e74c3c" // Red
    }
  }

  // Budget form
  $scope.budgetForm = {
    category: "",
    limit: 0,
    period: "month",
  }

  // Show add budget modal
  $scope.showAddBudgetModal = () => {
    $scope.closeModals()
    $scope.editingBudget = null
    $scope.budgetForm = {
      category: "Food",
      limit: 0,
      period: "month",
    }
    $scope.modals.addBudget = true
  }

  // Edit budget
  $scope.editBudget = (budget) => {
    $scope.closeModals()
    $scope.editingBudget = budget
    $scope.budgetForm = {
      category: budget.category,
      limit: budget.amount,
      period: budget.period || "month",
    }
    $scope.modals.addBudget = true
  }

  // Save budget
  $scope.saveBudget = () => {
    const budgetData = {
      category: $scope.budgetForm.category.toLowerCase(),
      amount: Number.parseFloat($scope.budgetForm.limit),
      period: $scope.budgetForm.period,
    }

    $http({
      method: "POST",
      url: "/api/budgets/add",
      data: $.param(budgetData),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    })
      .then((response) => {
        if (response.data === "success") {
          // Reload budgets
          $scope.loadBudgetsCount()

          // Close modal
          $scope.closeModals()

          // Show notification
          alert($scope.editingBudget ? "Budget updated successfully!" : "Budget created successfully!")
        } else {
          alert("Failed to save budget")
        }
      })
      .catch((error) => {
        console.error("Error saving budget:", error)
        alert("Error saving budget: " + (error.data || "Unknown error"))
      })
  }

  // Delete budget
  $scope.deleteBudget = (budget) => {
    if (confirm("Are you sure you want to delete this budget?")) {
      $http({
        method: "POST",
        url: "/api/budgets/delete",
        data: $.param({ id: budget.id }),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      })
        .then((response) => {
          if (response.data === "success") {
            // Reload budgets
            $scope.loadBudgetsCount()

            // Show notification
            alert("Budget deleted successfully!")
          } else {
            alert("Failed to delete budget")
          }
        })
        .catch((error) => {
          console.error("Error deleting budget:", error)
          alert("Error deleting budget: " + (error.data || "Unknown error"))
        })
    }
  }

  // Goals
  $scope.goals = [
    {
      id: 1,
      name: "Emergency Fund",
      target: 10000,
      current: 5500,
      deadline: "December 31, 2025",
      notes: "Save for unexpected expenses",
    },
    {
      id: 2,
      name: "New Car",
      target: 25000,
      current: 8000,
      deadline: "June 30, 2026",
      notes: "Saving for a new electric car",
    },
    {
      id: 3,
      name: "Vacation",
      target: 5000,
      current: 2800,
      deadline: "August 15, 2025",
      notes: "Summer vacation in Europe",
    },
  ]

  // Get goal percentage
  $scope.getGoalPercentage = (goal) => Math.min(Math.round((goal.current / goal.target) * 100), 100)

  // Goal form
  $scope.goalForm = {
    name: "",
    target: 0,
    current: 0,
    deadline: new Date(),
    notes: "",
  }

  // Show add goal modal
  $scope.showAddGoalModal = () => {
    $scope.closeModals()
    $scope.editingGoal = null
    $scope.goalForm = {
      name: "",
      target: 0,
      current: 0,
      deadline: new Date(),
      notes: "",
    }
    $scope.modals.addGoal = true
  }

  // Edit goal
  $scope.editGoal = (goal) => {
    $scope.closeModals()
    $scope.editingGoal = goal
    $scope.goalForm = {
      name: goal.name,
      target: goal.target,
      current: goal.current,
      deadline: new Date(), // In a real app, parse the date string
      notes: goal.notes,
    }
    $scope.modals.addGoal = true
  }

  // Save goal
  $scope.saveGoal = () => {
    // Create goal object
    var goal = {
      name: $scope.goalForm.name,
      target: Number.parseFloat($scope.goalForm.target),
      current: Number.parseFloat($scope.goalForm.current),
      deadline: $scope.goalForm.deadline.toLocaleDateString(), // Simplified for demo
      notes: $scope.goalForm.notes,
    }

    // If editing, update existing goal
    if ($scope.editingGoal) {
      var index = $scope.goals.findIndex((g) => g.id === $scope.editingGoal.id)
      if (index !== -1) {
        goal.id = $scope.editingGoal.id
        $scope.goals[index] = goal
      }
    } else {
      // Add new goal
      goal.id = $scope.goals.length + 1
      $scope.goals.push(goal)
    }

    // Close modal
    $scope.closeModals()

    // Update goal count
    $scope.user.goalCount = $scope.goals.length

    // Show notification
    alert($scope.editingGoal ? "Goal updated successfully!" : "Goal added successfully!")
  }

  // Delete goal
  $scope.deleteGoal = (goal) => {
    if (confirm("Are you sure you want to delete this goal?")) {
      // Remove from goals
      var index = $scope.goals.findIndex((g) => g.id === goal.id)
      if (index !== -1) {
        $scope.goals.splice(index, 1)
      }

      // Update goal count
      $scope.user.goalCount = $scope.goals.length

      // Show notification
      alert("Goal deleted successfully!")
    }
  }

  // Contribute to goal
  $scope.contributeToGoal = (goal) => {
    $scope.closeModals()
    $scope.selectedGoal = goal
    $scope.contributionForm = {
      amount: 0,
      date: new Date(),
      notes: "",
    }
    $scope.modals.contributeGoal = true
  }

  // Save contribution
  $scope.saveContribution = () => {
    // Add contribution to goal
    var index = $scope.goals.findIndex((g) => g.id === $scope.selectedGoal.id)
    if (index !== -1) {
      $scope.goals[index].current += Number.parseFloat($scope.contributionForm.amount)

      // Show notification
      alert("Contribution added to " + $scope.selectedGoal.name + "!")
    }

    // Close modal
    $scope.closeModals()
  }

  // Reports
  $scope.reportFilter = {
    type: "spending",
    period: "month",
  }

  // Get report title
  $scope.getReportTitle = () => {
    var type = $scope.reportFilter.type
    var period = $scope.reportFilter.period

    var typeText =
      type === "spending" ? "Spending by Category" : type === "income" ? "Income vs Expenses" : "Savings Rate"

    var periodText =
      period === "month"
        ? "This Month"
        : period === "quarter"
          ? "This Quarter"
          : period === "year"
            ? "This Year"
            : "Custom Range"

    return typeText + " - " + periodText
  }

  // Report summary
  $scope.reportSummary = [
    { label: "Total Income", value: "$3,550.00" },
    { label: "Total Expenses", value: "$1,850.45" },
    { label: "Net Savings", value: "$1,699.55" },
    { label: "Savings Rate", value: "47.9%" },
    { label: "Largest Expense", value: "Food ($350.00)" },
  ]

  // Export report
  $scope.exportReport = () => {
    alert("Report exported! (This would download a PDF or CSV in a real app)")
  }

  // Initialize report chart
  function initReportChart() {
    if (document.getElementById("reportChart")) {
      var ctx = document.getElementById("reportChart").getContext("2d")

      // Different chart based on report type
      if ($scope.reportFilter.type === "spending") {
        // Spending by category chart
        var chartSpending = new Chart(ctx, {
          type: "pie",
          data: {
            labels: ["Food", "Shopping", "Transport", "Entertainment", "Utilities", "Other"],
            datasets: [
              {
                data: [350, 210, 180, 175, 250, 685.45],
                backgroundColor: ["#ffeaa7", "#fab1a0", "#81ecec", "#a29bfe", "#74b9ff", "#b2bec3"],
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            legend: {
              position: "right",
            },
          },
        })
      } else if ($scope.reportFilter.type === "income") {
        // Income vs Expenses chart
        var chartIncome = new Chart(ctx, {
          type: "bar",
          data: {
            labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
            datasets: [
              {
                label: "Income",
                backgroundColor: "#27ae60",
                data: [3000, 3000, 3200, 3200, 3550, 3550],
              },
              {
                label: "Expenses",
                backgroundColor: "#e74c3c",
                data: [1800, 1750, 1900, 1700, 1850, 1850],
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              yAxes: [
                {
                  ticks: {
                    beginAtZero: true,
                    callback: (value) => "$" + value,
                  },
                },
              ],
            },
          },
        })
      } else {
        // Savings rate chart
        var chartSavings = new Chart(ctx, {
          type: "line",
          data: {
            labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
            datasets: [
              {
                label: "Savings Rate (%)",
                borderColor: "#3498db",
                backgroundColor: "rgba(52, 152, 219, 0.2)",
                data: [40, 41.7, 40.6, 46.9, 47.9, 47.9],
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              yAxes: [
                {
                  ticks: {
                    beginAtZero: true,
                    callback: (value) => value + "%",
                  },
                },
              ],
            },
          },
        })
      }
    }
  }

  // Settings
  $scope.settings = {
    profile: {
      name: "",
      email: "",
      phone: "",
    },
    password: {
      current: "",
      new: "",
      confirm: "",
    },
    preferences: {
      currency: "USD",
      theme: "light",
      notifications: true,
    },
  }

  // Load settings
  $scope.loadSettings = () => {
    // Load profile settings from user data
    $scope.settings.profile.name = $scope.user.name
    $scope.settings.profile.email = $scope.user.email
    $scope.settings.profile.phone = $scope.user.phone || ""
  }

  // Save profile settings
  $scope.saveProfileSettings = () => {
    $http
      .put("/api/user", {
        name: $scope.settings.profile.name,
        email: $scope.settings.profile.email,
        phone: $scope.settings.profile.phone,
      })
      .then((response) => {
        if (response.data.success) {
          // Update user data
          $scope.user.name = response.data.user.name
          $scope.user.email = response.data.user.email

          // Show notification
          alert("Profile settings saved successfully!")
        } else {
          alert(response.data.message || "Failed to save profile settings")
        }
      })
      .catch((error) => {
        console.error("Error saving profile settings:", error)
        alert("Error saving profile settings: " + (error.data ? error.data.message : "Unknown error"))
      })
  }

  // Change password
  $scope.changePassword = () => {
    // Validate password
    if ($scope.settings.password.new !== $scope.settings.password.confirm) {
      alert("New passwords do not match!")
      return
    }

    $http
      .put("/api/user/password", {
        currentPassword: $scope.settings.password.current,
        newPassword: $scope.settings.password.new,
      })
      .then((response) => {
        if (response.data.success) {
          // Reset form
          $scope.settings.password = {
            current: "",
            new: "",
            confirm: "",
          }

          // Show notification
          alert("Password changed successfully!")
        } else {
          alert(response.data.message || "Failed to change password")
        }
      })
      .catch((error) => {
        console.error("Error changing password:", error)
        alert("Error changing password: " + (error.data ? error.data.message : "Unknown error"))
      })
  }

  // Save preferences
  $scope.savePreferences = () => {
    // In a real app, save preferences to server
    alert("Preferences saved successfully!")
  }

  // Notifications
  $scope.notifications = [
    {
      id: 1,
      type: "alert",
      icon: "⚠️",
      message: "You've exceeded your Entertainment budget by $25!",
      time: "2 hours ago",
      read: false,
    },
    {
      id: 2,
      type: "info",
      icon: "📊",
      message: "Your monthly financial report is ready to view.",
      time: "Yesterday",
      read: false,
    },
    {
      id: 3,
      type: "success",
      icon: "🎯",
      message: "You're halfway to your Vacation savings goal!",
      time: "3 days ago",
      read: true,
    },
  ]

  // Show notifications
  $scope.showNotifications = () => {
    $scope.closeModals()
    $scope.modals.notifications = true
  }

  // Mark notification as read
  $scope.markAsRead = (notification) => {
    notification.read = true
  }

  // Mark all notifications as read
  $scope.markAllAsRead = () => {
    $scope.notifications.forEach((notification) => {
      notification.read = true
    })
  }

  // Check if there are unread notifications
  $scope.hasUnreadNotifications = () => $scope.notifications.some((notification) => !notification.read)

  // Add notification
  function addNotification(notification) {
    notification.id = $scope.notifications.length + 1
    notification.read = false
    $scope.notifications.unshift(notification)
  }

  // Initialize spending chart
  setTimeout(() => {
    if (document.getElementById("spendingChart")) {
      var ctx = document.getElementById("spendingChart").getContext("2d")
      var chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        datasets: [
          {
            label: "Expenses",
            backgroundColor: "#e74c3c",
            data: [1250, 1500, 1320, 1800, 1650, 1850],
          },
          {
            label: "Income",
            backgroundColor: "#27ae60",
            data: [2800, 2800, 3000, 3200, 3200, 3200],
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          yAxes: [
            {
              ticks: {
                beginAtZero: true,
                callback: (value) => "$" + value,
              }
            }
          }
        }
      });
      \
    }
    \
  }, 100)

  // Logout function
  $scope.logout = () => {
    $http({
      method: "POST",
      url: "/api/logout",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    })
      .then((response) => {
        if (response.data === "success") {
          window.location.href = "index.html"
        } else {
          alert("Logout failed")
        }
      })
      .catch((error) => {
        console.error("Logout error:", error)
        // Redirect anyway
        window.location.href = "index.html"
      })
  }

  // Initialize the controller
  $scope.loadUserData()
})
