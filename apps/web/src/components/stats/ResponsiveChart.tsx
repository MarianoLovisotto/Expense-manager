import { ResponsiveContainer } from "recharts";

// Charts take the width of their container and a fixed height.
export function ResponsiveChart({
  height,
  children,
}: {
  height: number;
  children: React.ReactElement;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}
