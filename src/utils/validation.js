import validator from "validator";

/* 
   SIGNUP VALIDATION
 */
const validateSignUpData = (req) => {
  const { emailId, firstName, lastName, password } = req.body;
  const errors = [];

  if (!emailId || !validator.isEmail(emailId)) {
    errors.push("Email ID is not valid");
  }

  if (!firstName || firstName.trim().length < 4) {
    errors.push("First name must be at least 4 characters long");
  }

  if (!lastName || lastName.trim().length < 2) {
    errors.push("Last name must be at least 2 characters long");
  }

  if (
    !password ||
    !validator.isStrongPassword(password, {
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
  ) {
    errors.push(
      "Password must contain uppercase, lowercase, number and symbol"
    );
  }

  return errors;
};

/* 
   PROFILE VALIDATION 
 */
const validateProfileData = (req) => {
  const { firstName, lastName, age, gender, photoUrl, about, skills } = req.body;
  const errors = [];

  if (firstName && firstName.trim().length < 4) {
    errors.push("First name must be at least 4 characters long");
  }

  if (lastName && lastName.trim().length < 2) {
    errors.push("Last name must be at least 2 characters long");
  }

  if (age && (age < 18 || age > 80)) {
    errors.push("Age must be between 18 and 80");
  }

  if (gender) {
    const g = gender.toLowerCase();
    if (!["male", "female", "others"].includes(g)) {
      errors.push("Gender must be male, female, or others");
    }
    req.body.gender = g; 
  }

  if (photoUrl && !validator.isURL(photoUrl)) {
    errors.push("Photo URL is not valid");
  }

  if (about && about.length > 500) {
    errors.push("About cannot exceed 500 characters");
  }

  if (skills && (!Array.isArray(skills) || skills.some(s => typeof s !== "string"))) {
    errors.push("Skills must be an array of strings");
  }

  return errors;
};

export { validateSignUpData, validateProfileData };
