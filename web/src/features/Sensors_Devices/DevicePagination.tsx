import React from "react";
import Pagination, { type PaginationProps } from "../../components/Pagination";

export type DevicePaginationProps = PaginationProps;

export const DevicePagination: React.FC<DevicePaginationProps> = (props) => {
  return <Pagination itemLabel="thiết bị" {...props} />;
};

export default DevicePagination;
