// components/Loader.jsx
// A small reusable spinner shown while we wait for API calls.

function Loader({ text = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-10">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
      <p className="text-sm text-gray-400 mt-3">{text}</p>
    </div>
  );
}

export default Loader;
