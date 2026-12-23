import Head from "../components/Head";
import Foods from "./nutrition/Foods";

export default function Nutrition({ onUnauthorized }: { onUnauthorized: () => void }) {
  return (
    <>
      <Head first="Nutrition." second="Your food library." />
      <div className="grid">
        <Foods onUnauthorized={onUnauthorized} />
      </div>
    </>
  );
}
