import { PiImageFill } from "react-icons/pi";

export default function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-shimmer bg-gray-200  ${className}`}></div>
  );
}

export function ImageSkeleton({className}:{className?:string}){
  return(
    <div className={`flex items-center justify-center animate-shimmer  ${className}`}>
        <PiImageFill aria-hidden className="h-12 w-12 text-gray-100" />
    </div>
  )
}

export function CertImgSkeleton({className}:{className?:string}){
  return(
    <div className={`flex items-center justify-center animate-pulse  ${className}`}>
        <PiImageFill aria-hidden className="h-44 w-44 text-gray-100" />
    </div>
  )
}