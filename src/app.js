
import express from 'express';
import connectDB from './config/database.js';
import cookieParser from 'cookie-parser';
import authRouter from './routes/authRouter.js';
import profileRouter from './routes/profileRouter.js';
import requestRouter from './routes/requestRouter.js';
import connectionRouter from './routes/connectionRouter.js';
import chatRouter from './routes/chatRouter.js'; 
import { createServer } from "http";
import initSocket from './utils/socket.js';
import cors from 'cors';

const app = express();
const PORT =  3000;

app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin:  "http://localhost:5173",
    credentials: true
  })
);

app.use('/api/', authRouter);
app.use('/api', profileRouter);
app.use('/api', requestRouter);
app.use('/api', connectionRouter);
app.use('/api', chatRouter); 

const httpServer = createServer(app);
initSocket(httpServer);

const startServer = async () => {
  try {
    await connectDB();
    console.log(' Connected to MongoDB');

    httpServer.listen(PORT, () => {
      console.log(` Server is running on port ${PORT}`);
      console.log(` Socket.IO initialized`);
    });
  } catch (error) {
    console.error(' Error connecting to MongoDB:', error);
    process.exit(1);
  }
};

startServer();