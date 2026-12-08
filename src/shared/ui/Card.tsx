import type React from "react";
import { Children, type CSSProperties, type FC, Fragment, type HTMLAttributes, type ReactNode } from "react";

import { theme } from "../../App.styles.ts";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    children: ReactNode;
    padding?: number | string;
    style?: CSSProperties;
}

/** Surface: a fill one step lighter than the page with a faint hairline outline. */
export const Card: FC<CardProps> = ({ children, padding = 16, style, onClick, ...rest }) => (
    <div
        onClick={onClick}
        // A clickable card is a button for keyboards and screen readers too
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
            onClick
                ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
                      }
                  }
                : undefined
        }
        style={{
            background: theme.colors.surface,
            border: `1px solid ${theme.colors.hairline}`,
            borderRadius: theme.colors.radiusCard,
            padding,
            boxSizing: "border-box",
            cursor: onClick ? "pointer" : undefined,
            ...style,
        }}
        {...rest}
    >
        {children}
    </div>
);

export const Divider: FC<{ inset?: number }> = ({ inset = 0 }) => (
    <div style={{ height: 1, marginLeft: inset, background: theme.colors.border, opacity: 0.6 }} />
);

interface ListGroupProps {
    children: ReactNode;
    /** Left inset of the dividers: 68 aligns with the text after a 40 px avatar. */
    inset?: number;
}

/** One surface holding a list of rows separated by inset hairlines. */
export const ListGroup: FC<ListGroupProps> = ({ children, inset = 68 }) => (
    <Card padding={0} style={{ overflow: "hidden" }}>
        {Children.toArray(children).map((child, i) => (
            <Fragment key={i}>
                {i > 0 && <Divider inset={inset} />}
                {child}
            </Fragment>
        ))}
    </Card>
);