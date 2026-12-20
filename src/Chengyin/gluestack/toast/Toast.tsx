import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { ToastContext } from './ToastContext';
import { ToastList } from './ToastList';
import type { IToast, IToastInfo, IToastProps } from './types';
export const ToastProvider = ({
  children,
  ViewComponent = View,
}: {
  children: any;
  ViewComponent?: any;
}) => {
  const [toastInfo, setToastInfo] = useState<IToastInfo>({} as IToastInfo);
  const [visibleToasts, setVisibleToasts] = useState<{
    [key in string]: boolean;
  }>({});

  const timers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  React.useEffect(() => () => {
    timers.current.forEach(timeout => clearTimeout(timeout));
    timers.current.clear();
  }, []);
  const toastIndex = React.useRef(1);
  const ViewRef = React.useRef(ViewComponent);

  const hideAll = React.useCallback(() => {
    setVisibleToasts({});
  }, [setVisibleToasts]);

  const hideToast = React.useCallback(
    (id: string) => {
      setVisibleToasts((prevVisibleToasts) => ({
        ...prevVisibleToasts,
        [id]: false,
      }));
    },
    [setVisibleToasts]
  );

  const isActive = React.useCallback(
    (id: string) => {
      for (const toastPosition of Object.keys(
        toastInfo
      ) as (keyof typeof toastInfo)[]) {
        const positionArray: Array<IToast> = toastInfo[toastPosition];
        if (positionArray.findIndex((toastData) => toastData.id === id) > -1) {
          return true;
        }
      }
      return false;
    },
    [toastInfo]
  );

  const removeToast = React.useCallback(
    (id: string) => {
      setToastInfo((prev) => {
        for (const toastPosition of Object.keys(
          prev
        ) as (keyof typeof prev)[]) {
          const positionArray: Array<IToast> = prev[toastPosition];
          const isToastPresent =
            positionArray.findIndex((toastData) => toastData.id === id) > -1;

          if (isToastPresent) {
            const newPositionArray = positionArray.filter(
              (item) => item.id !== id
            );
            const temp: any = {};
            temp[toastPosition] = newPositionArray;

            const newToastInfo = { ...prev, ...temp };
            return newToastInfo;
          }
        }

        return prev;
      });
      setVisibleToasts(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [setToastInfo]
  );

  const setToast = React.useCallback(
    (props: IToastProps): string => {
      const {
        placement = 'bottom',
        render,
        id = `${toastIndex.current++}`,
        duration = 5000,
      } = props;

      if (render) {
        const previous = timers.current.get(id);
        if (previous != null) {
          clearTimeout(previous);
          timers.current.delete(id);
        }
        const component = render({ id });

        setVisibleToasts(old => ({ ...old, [id]: true }));
        setToastInfo((prev: IToastInfo): IToastInfo => {
          return {
            ...prev,
            [placement]: [
              ...(prev[placement] ? prev[placement] : []).filter(
                (t) => t.id !== id
              ),
              { component, id, config: props },
            ],
          };
        });

        if (duration !== null) {
          timers.current.set(id, setTimeout(() => {
            timers.current.delete(id);
            hideToast(id);
          }, duration));
        }
      }
      return id;
    },
    [hideToast]
  );

  React.useEffect(() => {
    ViewRef.current = ViewComponent;
  }, [ViewComponent]);

  const contextValue = React.useMemo(() => {
    return {
      toastInfo,
      setToastInfo,
      setToast,
      removeToast,
      hideAll,
      isActive,
      visibleToasts,
      setVisibleToasts,
      hideToast,
      ViewComponent: ViewRef,
    };
  }, [
    toastInfo,
    setToastInfo,
    setToast,
    removeToast,
    hideAll,
    isActive,
    visibleToasts,
    setVisibleToasts,
    hideToast,
  ]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <ToastList />
    </ToastContext.Provider>
  );
};

export const getToastHook = (ViewComponent: any) => {
  const useToast = () => {
    const {
      setToast,
      hideAll,
      isActive,
      hideToast,
      ViewComponent: ContextViewComponent,
    } = React.useContext(ToastContext);

    React.useEffect(() => {
      if (ContextViewComponent) {
        ContextViewComponent.current = ViewComponent;
      }
    }, [ViewComponent, ContextViewComponent]);

    const toast = useMemo(
      () => ({
        show: setToast,
        close: hideToast,
        closeAll: hideAll,
        isActive,
      }),
      [setToast, hideAll, isActive, hideToast]
    );

    return toast;
  };
  return useToast;
};
