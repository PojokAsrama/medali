import styles from "./photo-stamp.module.css";

/**
 * The name and the time the server received a photo, over the foot of
 * the photo, like a stamp. It is shown on screen only and is not written
 * into the file. The photo's frame places it, and `className` adds the
 * look of that frame, such as its rounded corners.
 */
export function PhotoStamp({
  name,
  time,
  className,
}: {
  name: string;
  time: string;
  className?: string | undefined;
}) {
  return (
    <figcaption
      className={
        className === undefined ? styles.stamp : `${styles.stamp} ${className}`
      }
    >
      <span>{name}</span>
      <span>{time}</span>
    </figcaption>
  );
}
