const express = require("express");
const mongoose = require("mongoose");
const methodOverride = require("method-override");
const Student = require("./models/mydataSchema");

const app = express();
const port = 3000;
//handle ejs file to pass data from app.js to html files
app.set("view engine", "ejs");
//convert from form data to json
app.use(express.urlencoded({ extended: true }));
//handle delete post from url because html have two methods only (post and get)
app.use(methodOverride("_method"));
//handle static files like images, css files, js files
app.use(express.static("public"));
//connect with monogoDB locally
mongoose
  .connect("mongodb://127.0.0.1:27017/MET")
  .then(() => {
    app.listen(port, () => {
      console.log(`http://localhost:${port}/`);
    });
  })
  .catch((err) => {
    console.log("Mongo Connect Error:", err);
  });

// render the 404 page with an optional message
const renderNotFound = (res, message) => res.status(404).render("404", { message });

// runs before every route that has ":id" in its path.
// if the id is not a valid MongoDB ObjectId (e.g. "/user/view/abc"), show 404
// instead of letting findById throw a CastError (which would become a 500 error)
app.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return renderNotFound(res, "This student does not exist.");
  }
  next();
});

app.get("/", async (req, res) => {
  try {
    const students = await Student.find();
    res.render("index", { students });
  } catch (err) {
    res.status(400).send({ message: "Error viewing students", err });
  }
});

app.get("/user/add", (req, res) => {
  res.render("user/add");
});

app.post("/user/add", async (req, res) => {
  try {
    const newStudent = new Student(req.body);
    await newStudent.save();
    console.log("Student saved:", newStudent);
    res.redirect("/");
  } catch (err) {
    if (err.name === "ValidationError") {
      console.log("Validation Error:", err.message);
      return res.status(400).send("Validation Error: " + err.message);
    }
    console.log("Error saving student:", err);
    res.status(500).send("Something went wrong");
  }
});

app.get("/user/view/:id", async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return renderNotFound(res, "This student does not exist.");
    res.render("user/view", { student });
  } catch (err) {
    console.log("Error loading view page:", err);
    res.status(500).send("Error loading student details");
  }
});

// one route, two methods:
//   GET  -> open the edit form, pre-filled with the student's current data
//   POST -> the form was submitted: save the changes and go back home
app
  .route("/user/edit/:id")
  .get(async (req, res) => {
    try {
      const student = await Student.findById(req.params.id);
      if (!student) return renderNotFound(res, "This student does not exist.");
      res.render("user/edit", { student });
    } catch (err) {
      console.log("Error loading edit page:", err);
      res.status(500).send("Error loading edit page");
    }
  })
  .post(async (req, res) => {
    try {
      const student = await Student.findByIdAndUpdate(req.params.id, req.body, { runValidators: true });
      if (!student) return renderNotFound(res, "This student does not exist.");
      res.redirect("/");
    } catch (err) {
      if (err.name === "ValidationError") {
        console.log("Validation Error:", err.message);
        return res.status(400).send("Validation Error: " + err.message);
      }
      console.log("Error updating student:", err);
      res.status(500).send("Something went wrong while updating");
    }
  });

app.delete("/user/:id", async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return renderNotFound(res, "This student does not exist.");
    console.log(`Student ${req.params.id} deleted`);
    res.redirect("/");
  } catch (err) {
    console.error("Error deleting student:", err);
    res.status(500).send("Error deleting student");
  }
});

// escape characters that have a special meaning in regex ( . * + ? ( ) [ ] ...)
// so the user's text is searched literally and can't break the query
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

app.get("/user/search", async (req, res) => {
  try {
    let { name } = req.query;
    name = name ? name.trim() : "";

    // empty search = no filter, so go back to the home page (full table)
    if (!name) return res.redirect("/");

    const words = name.split(/\s+/).map(escapeRegex);
    const fullText = words.join("\\s+");

    const conditions = [
      // the text is part of the first name or the last name
      { first_name: { $regex: fullText, $options: "i" } },
      { last_name: { $regex: fullText, $options: "i" } },
    ];

    // full name like "moamen yasser": first word must match the first name
    // AND the rest must match the last name
    if (words.length > 1) {
      conditions.push({
        first_name: { $regex: words[0], $options: "i" },
        last_name: { $regex: words.slice(1).join("\\s+"), $options: "i" },
      });
    }

    const students = await Student.find({ $or: conditions });
    res.render("user/search", { students, name });
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).send("Server error");
  }
});

// catch-all: any URL that didn't match a route above shows the 404 page
// (must stay the LAST route)
app.use((req, res) => {
  renderNotFound(res);
});
