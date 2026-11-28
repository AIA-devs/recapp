import type { Choice } from "../ui/Segmented";
import type { StageSize } from "../state/viewParams";

export const SIZE_CHOICES: readonly Choice<StageSize>[] = [
  { value: "fit", label: "Product", title: "The stage laid out as the product's show page lays it out, with the rail beside it when there is room" },
  { value: "full-width", label: "Wide", title: "Full width: the stage takes the whole width of the window, with no rail, to look closely" },
  { value: "1280x720", label: "1280×720" },
  { value: "960x540", label: "960×540" },
  { value: "640x360", label: "640×360" },
  { value: "phone", label: "Phone", title: "The product's narrow layout, one column" },
];
