import Card from "../components/Card";
import Head from "../components/Head";

/** Placeholder: nutrition tracking is prepared here and will be defined later. */
export default function Nutrition() {
  return (
    <>
      <Head first="Nutrition tracking is not set up yet." second="We will define it together." />
      <div className="grid">
        <Card title="Nutrition" cols={4} tag="Not set up yet" source="Definition pending">
          <p className="muted">
            No nutrition data is stored. Daily macros against your targets, the last 7 days of protein and food logging will appear here once they are defined.
          </p>
        </Card>
      </div>
    </>
  );
}
