const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// define the Schema (the structure of the student)
const studentSchema = new Schema({
  first_name: { type: String, required: true },
  last_name:  { type: String, required: true },
  email:      { type: String, required: true, match: [/^\S+@\S+\.\S+$/, "Invalid email format"] },
  phone:      { type: String },
  gender:     { type: String },
  age:        { type: Number },
  country:    { type: String },
  address:    { type: String },
}, { timestamps: true }); 


// Create a model based on that schema
const Student = mongoose.model("Student", studentSchema);

// export the model
module.exports = Student;
