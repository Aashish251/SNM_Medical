import type { ReactNode, Ref } from "react";
import type Slider from "react-slick";
import type { Settings } from "react-slick";

export interface CarouselProps {
  ref?: Ref<Slider>;
  slides: ReactNode[]; // Can be images or any JSX
  autoPlay?: boolean;
  interval?: number;
  className?: string;
  dots?: boolean;
  settings?: Settings;
}
