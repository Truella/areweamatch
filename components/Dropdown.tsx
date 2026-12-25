import * as Select from "@radix-ui/react-select";
import { createContext, useContext } from "react";

const MenuSettings = createContext({ theme: "Rose", disabled: false });
export function ThemedMain({
  children,
  theme,
  disabled,
  className,
}: {
  children: React.ReactNode;
  theme: string;
  disabled: boolean;
  className: string;
}) {
  return (
    <MenuSettings.Provider value={{ theme, disabled }}>
      <main className={className} data-theme={theme}>
        {children}
      </main>
    </MenuSettings.Provider>
  );
}
type Props = {
  label: string;
  options: (string | { value: string; text: string })[];
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  name?: string;
  defaultValue?: string;
  swatches?: boolean;
  wide?: boolean;
};

export function Dropdown({
  label,
  options,
  value,
  onChange,
  placeholder,
  name,
  defaultValue,
  swatches,
  wide,
}: Props) {
  const { theme, disabled } = useContext(MenuSettings);
  return (
    <Select.Root
      value={value}
      defaultValue={defaultValue}
      name={name}
      disabled={disabled}
      onValueChange={onChange}
    >
      <Select.Trigger aria-label={label} className="menuTrigger">
        <Select.Value placeholder={placeholder} />
        <Select.Icon asChild>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="m4 6 4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          data-theme={theme}
          className={wide ? "menuPanel wide" : "menuPanel"}
        >
          <Select.ScrollUpButton className="menuScroll" aria-hidden="true">
            ⌃
          </Select.ScrollUpButton>
          <Select.Viewport>
            {options.map((item) => {
              const { value, text } =
                typeof item === "string" ? { value: item, text: item } : item;
              return (
                <Select.Item
                  key={value}
                  value={value}
                  textValue={text}
                  className="menuItem"
                >
                  <Select.ItemText>
                    {swatches && <span className="swatch" data-theme={value} />}
                    {text}
                  </Select.ItemText>
                  <Select.ItemIndicator>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 18 18"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 9l4 4 8-9"
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </Select.ItemIndicator>
                </Select.Item>
              );
            })}
          </Select.Viewport>
          <Select.ScrollDownButton className="menuScroll" aria-hidden="true">
            ⌄
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
