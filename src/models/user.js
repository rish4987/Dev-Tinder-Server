import mongoose from "mongoose";
import validator from "validator";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 4,
      index: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
    },

    emailId: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate(value) {
        if (!validator.isEmail(value)) {
          throw new Error("Email ID is not valid");
        }
      },
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    age: {
      type: Number,
      required: true,
      min: 18,
      max: 80,
    },

    gender: {
      type: String,
      required: true,
      lowercase: true,
      enum: ["male", "female", "others"],
    },

    photoUrl: {
      type: String,
      validate(value) {
        if (value && !validator.isURL(value)) {
          throw new Error("Photo URL is not valid");
        }
      },
    },

    about: {
      type: String,
      maxlength: 500,
      trim: true,
    },

    skills: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.methods.getJWT = function () {
  return jwt.sign(
    { userId: this._id },
    "jwt_secret_key",
    { expiresIn: "1d" }
  );
};

userSchema.methods.validatePassword = async function (password) {
  return await bcrypt.compare(password, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;
