"""Global pagination wrapped in the API envelope."""
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class EnvelopePageNumberPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data, message: str = "ok") -> Response:
        return Response(
            {
                "success": True,
                "message": message,
                "data": {
                    "count": self.page.paginator.count,
                    "page": self.page.number,
                    "page_size": self.get_page_size(self.request),
                    "total_pages": self.page.paginator.num_pages,
                    "next": self.get_next_link(),
                    "previous": self.get_previous_link(),
                    "results": data,
                },
            }
        )


def paginate(request, queryset, serializer_class, *, context=None, message: str = "ok") -> Response:
    """Paginate a selector queryset and wrap serialized rows in the envelope."""
    paginator = EnvelopePageNumberPagination()
    page = paginator.paginate_queryset(queryset, request)
    serializer = serializer_class(page, many=True, context=context or {"request": request})
    return paginator.get_paginated_response(serializer.data, message=message)
