import axios from "axios";

export const getAdmin = async () => {
  const response = await axios.get("/api/admin");
  return response.data;
};
