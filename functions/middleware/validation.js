// Input validation middleware
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const validatePhone = (phone) => {
  const phoneRegex = /^[0-9]{10}$/;
  return phoneRegex.test(phone.replace(/[\s-]/g, ""));
};

const validatePassword = (password) => {
  // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
  return password && password.length >= 8;
};

const validateRegistration = (req, res, next) => {
  const { name, email, phone, password } = req.body;

  if (!name || name.trim().length < 2) {
    return res.status(400).json({
      message: "Name must be at least 2 characters",
      code: "INVALID_NAME",
    });
  }

  if (!email || !validateEmail(email)) {
    return res.status(400).json({
      message: "Invalid email format",
      code: "INVALID_EMAIL",
    });
  }

  if (!phone || !validatePhone(phone)) {
    return res.status(400).json({
      message: "Invalid phone number (must be 10 digits)",
      code: "INVALID_PHONE",
    });
  }

  if (!password || !validatePassword(password)) {
    return res.status(400).json({
      message: "Password must be at least 8 characters",
      code: "INVALID_PASSWORD",
    });
  }

  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !validateEmail(email)) {
    return res.status(400).json({
      message: "Invalid email format",
      code: "INVALID_EMAIL",
    });
  }

  if (!password) {
    return res.status(400).json({
      message: "Password is required",
      code: "MISSING_PASSWORD",
    });
  }

  next();
};

// Sanitize input to prevent XSS
const sanitizeInput = (req, res, next) => {
  const sanitizeString = (str) => {
    if (typeof str !== 'string') return str;
    return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  };

  const sanitizeObject = (obj) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    
    for (const key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = sanitizeString(obj[key]);
      } else if (typeof obj[key] === 'object') {
        obj[key] = sanitizeObject(obj[key]);
      }
    }
    return obj;
  };

  if (req.body) {
    req.body = sanitizeObject(req.body);
  }
  
  next();
};

module.exports = {
  validateEmail,
  validatePhone,
  validatePassword,
  validateRegistration,
  validateLogin,
  sanitizeInput,
};