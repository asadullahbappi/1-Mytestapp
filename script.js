(() => {
  const displayEl = document.getElementById("display");
  const expressionEl = document.getElementById("expression");
  const keypadEl = document.querySelector(".keypad");
  const clearBtn = document.querySelector('[data-action="clear"]');
  const historyToggle = document.getElementById("historyToggle");
  const historyPanel = document.getElementById("historyPanel");
  const historyList = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistory");
  const themeToggle = document.getElementById("themeToggle");

  const OP_SYMBOLS = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  const state = {
    currentValue: "0",
    previousValue: null,
    operator: null,
    waitingForOperand: false,
    lastOperator: null,
    lastOperand: null,
    justEvaluated: false,
    error: false,
    history: [],
  };

  function formatNumber(raw) {
    if (raw === "Error") return "Error";
    if (raw === "" || raw === "-") return raw || "0";

    const hasTrailingDot = raw.endsWith(".");
    const [intPart, decPart] = raw.split(".");
    const sign = intPart.startsWith("-") ? "-" : "";
    const digits = sign ? intPart.slice(1) : intPart;

    if (digits === "" && sign) return "-0";

    const formattedInt = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (hasTrailingDot) return `${sign}${formattedInt}.`;
    if (decPart !== undefined) return `${sign}${formattedInt}.${decPart}`;
    return `${sign}${formattedInt}`;
  }

  function normalizeResult(num) {
    if (!Number.isFinite(num)) return "Error";
    const rounded = Number(num.toPrecision(12));
    if (Math.abs(rounded) >= 1e12 || (rounded !== 0 && Math.abs(rounded) < 1e-9)) {
      return rounded.toExponential(6).replace(/\.?0+e/, "e");
    }
    return String(rounded);
  }

  function calculate(a, b, op) {
    switch (op) {
      case "+":
        return normalizeResult(a + b);
      case "-":
        return normalizeResult(a - b);
      case "*":
        return normalizeResult(a * b);
      case "/":
        if (b === 0) return "Error";
        return normalizeResult(a / b);
      default:
        return String(b);
    }
  }

  function updateClearLabel() {
    const isFresh =
      state.currentValue === "0" &&
      state.previousValue === null &&
      state.operator === null &&
      !state.error;
    clearBtn.textContent = isFresh ? "AC" : "C";
  }

  function updateOperatorHighlight() {
    document.querySelectorAll(".btn-op").forEach((btn) => {
      const isActive =
        state.operator === btn.dataset.operator && state.waitingForOperand;
      btn.classList.toggle("is-active", isActive);
    });
  }

  function renderDisplay() {
    const formatted = state.currentValue.includes("e")
      ? state.currentValue
      : formatNumber(state.currentValue);

    displayEl.textContent = formatted;
    displayEl.classList.toggle("is-small", formatted.length > 10);

    if (state.error) {
      expressionEl.textContent = "Cannot divide by zero";
    } else if (state.operator && state.previousValue !== null) {
      const prev = formatNumber(state.previousValue);
      const opSymbol = OP_SYMBOLS[state.operator] || state.operator;
      expressionEl.textContent = state.waitingForOperand
        ? `${prev} ${opSymbol}`
        : `${prev} ${opSymbol} ${formatted}`;
    } else if (!state.justEvaluated) {
      expressionEl.textContent = "";
    }

    updateClearLabel();
    updateOperatorHighlight();
  }

  function renderHistory() {
    if (state.history.length === 0) {
      historyList.innerHTML = '<li class="history-empty">No calculations yet</li>';
      return;
    }

    historyList.innerHTML = "";
    state.history.forEach((entry) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.innerHTML = `
        <span class="history-expr">${entry.expression}</span>
        <span class="history-res">= ${formatNumber(entry.result)}</span>
      `;
      btn.addEventListener("click", () => {
        state.currentValue = entry.result;
        state.waitingForOperand = false;
        state.justEvaluated = true;
        state.error = false;
        renderDisplay();
      });
      li.appendChild(btn);
      historyList.appendChild(li);
    });
  }

  function pushHistory(expression, result) {
    if (result === "Error") return;
    state.history.unshift({ expression, result });
    if (state.history.length > 20) state.history.pop();
    renderHistory();
  }

  function resetAll() {
    state.currentValue = "0";
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = false;
    state.lastOperator = null;
    state.lastOperand = null;
    state.justEvaluated = false;
    state.error = false;
    expressionEl.textContent = "";
    renderDisplay();
  }

  function inputDigit(digit) {
    if (state.error) {
      resetAll();
    }

    if (state.waitingForOperand || state.justEvaluated) {
      state.currentValue = digit;
      state.waitingForOperand = false;
      state.justEvaluated = false;
    } else {
      const plainLength = state.currentValue.replace(/[-.]/g, "").length;
      if (plainLength >= 15) return;
      state.currentValue =
        state.currentValue === "0" ? digit : state.currentValue + digit;
    }
    renderDisplay();
  }

  function inputDecimal() {
    if (state.error) {
      resetAll();
    }

    if (state.waitingForOperand || state.justEvaluated) {
      state.currentValue = "0.";
      state.waitingForOperand = false;
      state.justEvaluated = false;
    } else if (!state.currentValue.includes(".")) {
      state.currentValue += ".";
    }
    renderDisplay();
  }

  function handleOperator(nextOp) {
    if (state.error) return;

    const inputValue = parseFloat(state.currentValue);

    if (state.operator && state.waitingForOperand) {
      state.operator = nextOp;
      renderDisplay();
      return;
    }

    if (state.previousValue === null) {
      state.previousValue = state.currentValue;
    } else if (state.operator) {
      const prevNum = parseFloat(state.previousValue);
      const result = calculate(prevNum, inputValue, state.operator);
      if (result === "Error") {
        state.currentValue = "Error";
        state.error = true;
        state.previousValue = null;
        state.operator = null;
        renderDisplay();
        return;
      }
      state.currentValue = result;
      state.previousValue = result;
    }

    state.operator = nextOp;
    state.waitingForOperand = true;
    state.justEvaluated = false;
    renderDisplay();
  }

  function handleEquals() {
    if (state.error) return;

    if (state.operator && state.previousValue !== null) {
      const a = parseFloat(state.previousValue);
      const b = parseFloat(state.currentValue);
      const opSymbol = OP_SYMBOLS[state.operator] || state.operator;
      const exprText = `${formatNumber(state.previousValue)} ${opSymbol} ${formatNumber(state.currentValue)}`;
      const result = calculate(a, b, state.operator);

      if (result === "Error") {
        state.currentValue = "Error";
        state.error = true;
        state.previousValue = null;
        state.operator = null;
        renderDisplay();
        return;
      }

      state.lastOperator = state.operator;
      state.lastOperand = state.currentValue;
      state.currentValue = result;
      state.previousValue = null;
      state.operator = null;
      state.waitingForOperand = false;
      state.justEvaluated = true;
      expressionEl.textContent = `${exprText} =`;
      pushHistory(exprText, result);
      renderDisplay();
      return;
    }

    if (state.justEvaluated && state.lastOperator && state.lastOperand !== null) {
      const a = parseFloat(state.currentValue);
      const b = parseFloat(state.lastOperand);
      const opSymbol = OP_SYMBOLS[state.lastOperator] || state.lastOperator;
      const exprText = `${formatNumber(state.currentValue)} ${opSymbol} ${formatNumber(state.lastOperand)}`;
      const result = calculate(a, b, state.lastOperator);

      if (result === "Error") {
        state.currentValue = "Error";
        state.error = true;
        renderDisplay();
        return;
      }

      state.currentValue = result;
      expressionEl.textContent = `${exprText} =`;
      pushHistory(exprText, result);
      renderDisplay();
    }
  }

  function handleBackspace() {
    if (state.error) {
      resetAll();
      return;
    }
    if (state.waitingForOperand || state.justEvaluated) return;

    if (
      state.currentValue.length <= 1 ||
      (state.currentValue.length === 2 && state.currentValue.startsWith("-"))
    ) {
      state.currentValue = "0";
    } else {
      state.currentValue = state.currentValue.slice(0, -1);
    }
    renderDisplay();
  }

  function handleNegate() {
    if (state.error || state.currentValue === "0") return;
    state.currentValue = state.currentValue.startsWith("-")
      ? state.currentValue.slice(1)
      : `-${state.currentValue}`;
    renderDisplay();
  }

  function handlePercent() {
    if (state.error) return;
    const current = parseFloat(state.currentValue);
    if (state.operator && state.previousValue !== null && !state.waitingForOperand) {
      const base = parseFloat(state.previousValue);
      state.currentValue = normalizeResult((base * current) / 100);
    } else {
      state.currentValue = normalizeResult(current / 100);
    }
    renderDisplay();
  }

  keypadEl.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.digit !== undefined) {
      inputDigit(button.dataset.digit);
    } else if (button.dataset.operator !== undefined) {
      handleOperator(button.dataset.operator);
    } else if (button.dataset.action) {
      switch (button.dataset.action) {
        case "clear":
          resetAll();
          break;
        case "backspace":
          handleBackspace();
          break;
        case "decimal":
          inputDecimal();
          break;
        case "negate":
          handleNegate();
          break;
        case "percent":
          handlePercent();
          break;
        case "equals":
          handleEquals();
          break;
      }
    }
  });

  function flashButton(key) {
    const mappedKey = key === "=" ? "Enter" : key;
    const btn = document.querySelector(`[data-key="${CSS.escape(mappedKey)}"]`);
    if (!btn) return;
    btn.classList.add("is-pressed");
    setTimeout(() => btn.classList.remove("is-pressed"), 110);
  }

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const { key } = event;
    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      flashButton(key);
      inputDigit(key);
    } else if (key === "." || key === ",") {
      event.preventDefault();
      flashButton(".");
      inputDecimal();
    } else if (["+", "-", "*", "/"].includes(key)) {
      event.preventDefault();
      flashButton(key);
      handleOperator(key);
    } else if (key === "Enter" || key === "=") {
      event.preventDefault();
      flashButton("Enter");
      handleEquals();
    } else if (key === "Backspace") {
      event.preventDefault();
      flashButton("Backspace");
      handleBackspace();
    } else if (key === "Escape" || key.toLowerCase() === "c") {
      event.preventDefault();
      flashButton("Escape");
      resetAll();
    } else if (key === "%") {
      event.preventDefault();
      flashButton("%");
      handlePercent();
    }
  });

  historyToggle.addEventListener("click", () => {
    const isHidden = historyPanel.hidden;
    historyPanel.hidden = !isHidden;
    historyToggle.setAttribute("aria-expanded", String(isHidden));
  });

  clearHistoryBtn.addEventListener("click", () => {
    state.history = [];
    renderHistory();
  });

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("calc-theme", theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  try {
    const savedTheme = localStorage.getItem("calc-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      applyTheme(savedTheme);
    }
  } catch {
    // Ignore storage errors
  }

  renderDisplay();
})();
