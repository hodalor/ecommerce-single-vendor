import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    region: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
  },
  { timestamps: true }
);

shopSchema.methods.toJSON = function () {
  const obj = this.toObject();
  const hasPoint = Number.isFinite(obj.latitude) && Number.isFinite(obj.longitude);
  const query = hasPoint ? `${obj.latitude},${obj.longitude}` : obj.address;
  obj.mapsUrl = query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '';
  return obj;
};

export default mongoose.model('Shop', shopSchema);
