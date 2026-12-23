import { render, screen } from "@testing-library/react-native";
import HomeScreen from "../app/index";

test("the home screen shows the app name", async () => {
  await render(<HomeScreen />);
  expect(screen.getByText("__TITLE__")).toBeTruthy();
});
