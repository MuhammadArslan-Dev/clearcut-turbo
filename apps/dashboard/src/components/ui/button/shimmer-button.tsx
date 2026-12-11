'use client'
import React from 'react'
import ButtonShimmerOverlay from '../button-shimmer-overlay';
// Primitive now comes from the shared package. The framer-motion shimmer
// overlay (ButtonShimmerOverlay) and all props/behaviour are preserved — only
// the underlying MUI Joy primitive was replaced with the shared Button.
import Button from '@clearcut/ui/button';
import { Link } from '@/i18n/navigation';
import { useLinkPrefetch } from '@/hooks/useAllowPrefetch';

interface ShimmerButtonProps {
    /** Phase 169: when the click only navigates, pass the target: a real `<a href>` (prefetched, new tab works);
     *  `onClick` still runs first for synchronous side effects. Falls back to a normal button while disabled/loading. */
    href?: string,
    text: string,
    borderRadius?: string,
    disabled?: boolean,
    onClick?: () => void,
    shimmer?: boolean,
    icon?: React.ReactNode,
    iconPosition?: 'left' | 'right',
    size?: 'lg' | 'md' | 'sm',
    loading?: boolean,
    gap?: number,
    bgColor?: string
}
const ShimmerButton: React.FC<ShimmerButtonProps> = ({
    borderRadius = '50px',
    disabled,
    onClick = () => { },
    text,
    shimmer,
    icon,
    iconPosition = 'left',
    size = 'lg',
    loading = false,
    gap = 8,
    bgColor,
    href,

}) => {

    const paddingY = size === 'lg' ? '13px' : size === 'md' ? "11px" : "9px";
    const linkPrefetch = useLinkPrefetch();
    const asLink = Boolean(href) && !disabled && !loading;

    const content = (
        <>
            {shimmer && (
                <ButtonShimmerOverlay />
            )}
            <div className="flex items-center justify-center" style={{ gap: `${gap}px` }}>
                {iconPosition === 'left' && icon}
                <span className="leading-none">{text}</span>
                {iconPosition === 'right' && icon}
            </div>
        </>
    );

    return (
        <Button
            fullWidth
            rounded={borderRadius}
            bgColor={bgColor}
            sx={{ paddingY }}
            size={size}
            disabled={disabled}
            loading={loading}
            {...(asLink ? { asChild: true } : { onClick: () => { onClick(); } })}
        >
            {asLink ? (
                <Link href={href!} prefetch={linkPrefetch} onClick={() => onClick()}>
                    {content}
                </Link>
            ) : (
                content
            )}
        </Button>
    )
}

export default ShimmerButton 
