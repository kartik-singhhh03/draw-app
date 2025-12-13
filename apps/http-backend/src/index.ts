import express from "express";
import jwt from "jsonwebtoken";
import { middleware } from "./middleware";
import bcrypt from "bcrypt";
import { JWT_SECRET } from "@repo/backend-common";
import { CreateUserSchema, SignInSchema, CreateRoomSchema } from "@repo/common/types";
import { PrismaClientInstance as prismaClient } from "@repo/db/client";

 const app = express();
  app.use (express.json());
console.log("testing signup");
 app.post("/signup", async(req, res) => {
  //dbb call
  const parsedData = CreateUserSchema.safeParse(req.body);
 if(!parsedData.success){
    console.log("Validation errors:", parsedData.error.issues);
    return res.status(400).json({message: "Invalid data", errors: parsedData.error.issues});
 }
 console.log("signup data:", parsedData.data);
  try {
    const hashedPassword = await bcrypt.hash(parsedData.data.password, 10);
     const user =  await prismaClient.user.create({
    data: {
        email: parsedData.data?.username, 
        //hash password before storing in db
        password: hashedPassword,
        name: parsedData.data.name
    }
 });  
   res.json ({ 
    userId: user.id,
    message: "User signed up successfully" }); 
  

  } catch (err: any) {
  if (err.code === "P2002") {
    return res.status(409).json({
      message: "User with this email already exists"
    });
  }

  console.error("Prisma Error:", err);
  res.status(500).json({
    message: "Internal server error"
  });
  }




 });

app.post("/signin", async (req, res) => {

  const parsedData = SignInSchema.safeParse(req.body);
  if(!parsedData.success) {
    res.json({
      message: "Incorrect inputs"
    })
    return;
  }
  const user = await prismaClient.user.findFirst({
    where: {
      email: parsedData.data.username
    }
  });

  if(!user) {
    res.status(401).json({
      message: "User does not exist"
    });
    return;
  }

  // Compare hashed password
  const isPasswordValid = await bcrypt.compare(parsedData.data.password, user.password);
  
  if(!isPasswordValid) {
    res.status(401).json({
      message: "Invalid credentials"
    });
    return;
  }

  
  try {
    const token = jwt.sign({
       userId : user.id

     }, JWT_SECRET);
    res.json({ token });
  } catch (err) {
    res.status(500).send("Error generating token");
  }
});


 app.post("/room",middleware,  async(req, res) => {
  const parsedData = CreateRoomSchema.safeParse(req.body);
  if(!parsedData.success) {
    console.log("Room validation errors:", parsedData.error.issues);
    res.json({
      message: "Incorrect inputs",
      errors: parsedData.error.issues
    })
    return;
  }
// @ts-ignore
  const userId = req.userId;

  await prismaClient.room.create({
    data: {
      slug: parsedData.data.name,
      adminId: userId
    }
  });
  //db call
  res.json ({
    roomId: "roomId123",
    name: "Conference Room",
    
  })


 });
 
 app.listen(3001, () => { 
    console.log("HTTP backend is running on http://localhost:3001");
 });    

