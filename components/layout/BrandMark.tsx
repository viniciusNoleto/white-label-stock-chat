import Image from 'next/image';
import { UtilsIf } from '@/src/components/utils/If';
import { BRAND_NAME } from '@/src/shared/constants/brand';

export function BrandMark({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <Image
        src="/icon-128.png"
        alt=""
        width={32}
        height={32}
        className="size-8 shrink-0"
      />

      <UtilsIf condition={showName}>
        {() => (
          <span className="font-semibold text-[15.5px] text-gray-900 dark:text-gray-100">
            {BRAND_NAME}
          </span>
        )}
      </UtilsIf>
    </span>
  );
}
