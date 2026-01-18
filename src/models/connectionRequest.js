import mongoose from "mongoose";

const connectionRequestSchema = new mongoose.Schema({

  fromUserId:{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  toUserId:{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['ignored','interested', 'accepted', 'rejected'],message:'{value} is incorrect status type', },
}, { timestamps: true });












connectionRequestSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });

connectionRequestSchema.pre('save', async function (next) {
  const connectionRequest = this;   
 if(connectionRequest.fromUserId.equals(connectionRequest.toUserId)){
    throw new Error("You cannot send a request to yourself");
 }

});
const ConnectionRequest = mongoose.model("ConnectionRequest", connectionRequestSchema);

export default ConnectionRequest;