// Amounts stay hidden until the app reads the stored choice, which only happens
// at its root. Component tests start with them visible, as most people see them.
import { useHiddenAmounts } from "../features/hidden-amounts/store";

beforeEach(() => useHiddenAmounts.setState({ hidden: false }));
