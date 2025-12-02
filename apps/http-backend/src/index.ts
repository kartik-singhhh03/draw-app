import express from "express";
import jwt from "jsonwebtoken";
import { middleware } from "./middleware";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";
import { CreateUserSchema, SignInSchema, CreateRoomSchema } from "@repo/common/types";
import { PrismaClientInstance as prismaClient } from "@repo/db/client";

 const app = express();

 app.post("/signup", async(req, res) => {
  //dbb call
  const parsedData = CreateUserSchema.safeParse(req.body);
 if(!parsedData.success){
    return res.status(400).json({message: "Invalid data"});
 }
  try {
      await prismaClient.user.create({
    data: {
        email: parsedData.data.username, 
        password: parsedData.data.password,
        name: parsedData.data.name
    }
 });  
   res.json ({ 
    userId: 1,
    message: "User signed up successfully" }); 
  

  } catch (err) {
    res.status(500).json({message: "Error creating user"});
  }




 });

app.post("/signin", (req, res) => {

  const userId = 1;
  try {
    const token = jwt.sign({ userId }, JWT_SECRET);
    res.json({ token });
  } catch (err) {
    res.status(500).send("Error generating token");
  }
});


 app.post("/room",middleware,  (req, res) => {
  const data = CreateRoomSchema.safeParse(req.body);
  if(!data.success) {
    res.json({
      message: "Incorrect inputs"
    })
    return;
  }
  res.json ({
    roomId: 1,
    name: "Conference Room",
    
  })


 });
 
 app.listen(3000, () => { 
    console.log("HTTP backend is running on http://localhost:3000");
 });    

