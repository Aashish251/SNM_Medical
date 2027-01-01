import React from "react";
import type { StepperProps } from "@shared/types/CommonType";
export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStep,
  onStepClick,
}) => {
  return (
    <div className="mb-6 flex items-start">
      {steps.map((step, index) => {
        const isActiveOrCompleted = currentStep >= step.id;
        return (
          <div
            key={step.id}
            className="relative flex min-w-0 flex-1 flex-col items-center"
          >
            {index < steps.length - 1 && (
              <div aria-hidden="true" className="absolute left-1/2 top-6 h-1 w-full -translate-y-1/2 bg-gray-200 sm:top-7">
                <div className={`h-full bg-to-two-right-theme-gradient transition-[width] duration-500 ${currentStep > step.id ? "w-full" : "w-0"}`} />
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                onStepClick && isActiveOrCompleted && onStepClick(step.id)
              }
              className={`relative z-10 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full font-semibold transition-colors duration-300 ${isActiveOrCompleted
                  ? "bg-to-two-right-theme-gradient text-white shadow-md hover:shadow-lg"
                  : "bg-gray-200 text-gray-600"
                }`}
              aria-current={isActiveOrCompleted ? "step" : undefined}
              aria-label={`Step ${step.id}: ${step.title}`}
            >
              {step.id}
            </button>
            <span className="mt-3 text-xs sm:text-sm font-medium bg-to-two-right-theme-gradient bg-clip-text text-transparent text-center whitespace-nowrap">
              {step.title}
            </span>
          </div>
        );
      })}
    </div>
  );
};
