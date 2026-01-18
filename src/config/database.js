import mongoose from "mongoose";


const connectDB = async () =>{
    await mongoose.connect('mongodb+srv://mrishabh123:rishabh1234@cluster0.mtmthzc.mongodb.net/');

}



export default connectDB;