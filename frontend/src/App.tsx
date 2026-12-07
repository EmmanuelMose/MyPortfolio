import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Navbar from "./components/navbar/Navbar";

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Toaster position="top-right" closeButton duration={4000} />
      <Routes>
        <Route path="*" element={null} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;